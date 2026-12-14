import { useEffect, useState } from 'react';
import { ImagePlus, Film, X, Globe, Users, BarChart3, Plus } from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import { useAuth } from '../context/AuthContext';

export default function PostModal({ isOpen, onClose, postToEdit = null, onSaved }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [existingMedia, setExistingMedia] = useState([]);
  const [newFiles, setNewFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [showPoll, setShowPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (postToEdit) {
      setCaption(postToEdit.caption || '');
      setVisibility(postToEdit.visibility || 'public');
      setExistingMedia(postToEdit.media || []);
      setShowPoll(false);
    } else {
      setCaption('');
      setVisibility('public');
      setExistingMedia([]);
      setShowPoll(false);
      setPollQuestion('');
      setPollOptions(['', '']);
    }
    setNewFiles([]);
    setPreviews([]);
  }, [isOpen, postToEdit]);

  useEffect(() => {
    const urls = newFiles.map((file) => ({
      url: URL.createObjectURL(file),
      type: file.type.startsWith('video/') ? 'video' : 'image',
      name: file.name,
    }));
    setPreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u.url));
    };
  }, [newFiles]);

  if (!isOpen) return null;

  const totalCount = existingMedia.length + newFiles.length;

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;
    if (totalCount + selected.length > 6) {
      showToast('You can attach up to 6 images or videos per post.', 'error');
      e.target.value = '';
      return;
    }
    const oversized = selected.find((f) => f.size > 25 * 1024 * 1024);
    if (oversized) {
      showToast(`"${oversized.name}" exceeds the 25MB file size limit.`, 'error');
      e.target.value = '';
      return;
    }
    setNewFiles((prev) => [...prev, ...selected]);
    e.target.value = '';
  };

  const removeExisting = (url) => {
    setExistingMedia((prev) => prev.filter((item) => item.url !== url));
  };

  const removeNew = (idx) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validPollOptions = showPoll
      ? pollOptions.map((o) => o.trim()).filter(Boolean)
      : [];

    if (!postToEdit && showPoll && validPollOptions.length < 2) {
      showToast('Please enter at least 2 poll options or remove the poll.', 'error');
      return;
    }

    if (
      !caption.trim() &&
      existingMedia.length === 0 &&
      newFiles.length === 0 &&
      validPollOptions.length < 2
    ) {
      showToast('Write a thought, add media, or include at least 2 poll options.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('caption', caption);
      formData.append('visibility', visibility);

      if (!postToEdit && showPoll && validPollOptions.length >= 2) {
        formData.append(
          'poll',
          JSON.stringify({
            question: pollQuestion.trim(),
            options: validPollOptions,
          })
        );
      }

      if (postToEdit) {
        formData.append(
          'retainedMedia',
          JSON.stringify(existingMedia.map((m) => m.url))
        );
      }

      newFiles.forEach((file) => {
        formData.append('media', file);
      });

      const res = postToEdit
        ? await api.put(`/posts/${postToEdit._id}`, formData)
        : await api.post('/posts', formData);

      showToast(postToEdit ? 'Post updated!' : 'Post published!', 'success');
      onSaved?.(res.data.post, Boolean(postToEdit));
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '1.08rem' }}>
            {postToEdit ? 'Edit Post' : 'Create Post'}
          </h3>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: 20 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <Avatar user={user} size={42} />
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <strong style={{ fontSize: '0.95rem' }}>{user?.fullName}</strong>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value)}
                  className="input-field"
                  style={{ width: 'auto', padding: '4px 10px', fontSize: '0.8rem' }}
                  aria-label="Post visibility"
                >
                  <option value="public">Public</option>
                  <option value="followers">Followers only</option>
                </select>
              </div>
              <textarea
                rows={4}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="What's on your mind? Add #hashtags to join topics..."
                className="textarea-field"
                style={{ resize: 'vertical', minHeight: 110 }}
                maxLength={2200}
              />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: 6,
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  {visibility === 'public' ? <Globe size={13} /> : <Users size={13} />}
                  {visibility === 'public' ? 'Visible to everyone' : 'Visible to followers'}
                </span>
                <span>{caption.length}/2200</span>
              </div>
            </div>
          </div>

          {(existingMedia.length > 0 || previews.length > 0) && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                gap: 10,
                marginTop: 16,
              }}
            >
              {existingMedia.map((item) => (
                <div
                  key={item.url}
                  style={{
                    position: 'relative',
                    borderRadius: 12,
                    overflow: 'hidden',
                    border: '1px solid var(--border-subtle)',
                    height: 120,
                  }}
                >
                  {item.type === 'video' ? (
                    <video
                      src={resolveMediaUrl(item.url)}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <img
                      src={resolveMediaUrl(item.url)}
                      alt="Existing media"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeExisting(item.url)}
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      border: 'none',
                      background: 'rgba(0,0,0,0.72)',
                      color: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                    aria-label="Remove media"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}

              {previews.map((item, idx) => (
                <div
                  key={item.url}
                  style={{
                    position: 'relative',
                    borderRadius: 12,
                    overflow: 'hidden',
                    border: '1px solid var(--border-subtle)',
                    height: 120,
                  }}
                >
                  {item.type === 'video' ? (
                    <video
                      src={item.url}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <img
                      src={item.url}
                      alt={item.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => removeNew(idx)}
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      border: 'none',
                      background: 'rgba(0,0,0,0.72)',
                      color: '#fff',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                    aria-label="Remove media"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {showPoll && !postToEdit && (
            <div
              style={{
                marginTop: 14,
                padding: 14,
                borderRadius: 14,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <strong style={{ fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <BarChart3 size={15} color="var(--accent)" /> Interactive Poll
                </strong>
                <button
                  type="button"
                  className="btn-ghost"
                  style={{ padding: 4, fontSize: '0.8rem' }}
                  onClick={() => setShowPoll(false)}
                >
                  Remove
                </button>
              </div>
              <input
                type="text"
                className="input-field"
                style={{ marginBottom: 8, padding: '8px 12px' }}
                placeholder="Ask a poll question (optional)..."
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                maxLength={160}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {pollOptions.map((opt, idx) => (
                  <input
                    key={idx}
                    type="text"
                    className="input-field"
                    style={{ padding: '8px 12px' }}
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) => {
                      const next = [...pollOptions];
                      next[idx] = e.target.value;
                      setPollOptions(next);
                    }}
                    maxLength={80}
                  />
                ))}
              </div>
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: 8 }}
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                >
                  <Plus size={14} /> Add option
                </button>
              )}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 18,
              paddingTop: 14,
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <ImagePlus size={16} />
                <span>Photos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={handleFileChange}
                />
              </label>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <Film size={16} />
                <span>Video</span>
                <input
                  type="file"
                  accept="video/*"
                  hidden
                  onChange={handleFileChange}
                />
              </label>
              {!postToEdit && (
                <button
                  type="button"
                  className={`btn btn-sm ${showPoll ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setShowPoll((prev) => !prev)}
                >
                  <BarChart3 size={16} />
                  <span>Poll</span>
                </button>
              )}
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : postToEdit ? 'Save Changes' : 'Publish Post'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
