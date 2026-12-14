import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  Eye,
  Trash2,
  ImagePlus,
  Sparkles,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import { formatTimeAgo } from '../hooks/useTimeAgo';

const STORY_GRADIENTS = [
  'linear-gradient(135deg, #7c5cff 0%, #ec4899 100%)',
  'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
  'linear-gradient(135deg, #f97316 0%, #db2777 100%)',
  'linear-gradient(135deg, #10b981 0%, #0284c7 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #6d28d9 60%, #ec4899 100%)',
];

export default function StoriesBar() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  // Viewer state
  const [activeGroupIdx, setActiveGroupIdx] = useState(-1);
  const [activeItemIdx, setActiveItemIdx] = useState(0);

  // Creator modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [storyText, setStoryText] = useState('');
  const [storyGradient, setStoryGradient] = useState(STORY_GRADIENTS[0]);
  const [storyFile, setStoryFile] = useState(null);
  const [storyPreview, setStoryPreview] = useState('');
  const [publishing, setPublishing] = useState(false);

  const loadStories = useCallback(async () => {
    try {
      const { data } = await api.get('/stories');
      setGroups(data.groups || []);
    } catch (_) {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  useEffect(() => {
    if (!storyFile) {
      setStoryPreview('');
      return;
    }
    const url = URL.createObjectURL(storyFile);
    setStoryPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [storyFile]);

  const activeGroup = activeGroupIdx >= 0 ? groups[activeGroupIdx] : null;
  const activeStory = activeGroup?.items?.[activeItemIdx] || null;

  // Mark story viewed when opened
  useEffect(() => {
    if (!activeStory || activeStory.viewed) return;
    api
      .post(`/stories/${activeStory._id}/view`)
      .then(() => {
        setGroups((prev) =>
          prev.map((g, gIdx) => {
            if (gIdx !== activeGroupIdx) return g;
            const updatedItems = g.items.map((item, iIdx) =>
              iIdx === activeItemIdx ? { ...item, viewed: true } : item
            );
            return {
              ...g,
              items: updatedItems,
              hasUnviewed: updatedItems.some((item) => !item.viewed),
            };
          })
        );
      })
      .catch(() => {});
  }, [activeStory?._id, activeGroupIdx, activeItemIdx]);

  const goNextStory = () => {
    if (!activeGroup) return;
    if (activeItemIdx < activeGroup.items.length - 1) {
      setActiveItemIdx((i) => i + 1);
    } else if (activeGroupIdx < groups.length - 1) {
      setActiveGroupIdx((g) => g + 1);
      setActiveItemIdx(0);
    } else {
      setActiveGroupIdx(-1);
    }
  };

  const goPrevStory = () => {
    if (!activeGroup) return;
    if (activeItemIdx > 0) {
      setActiveItemIdx((i) => i - 1);
    } else if (activeGroupIdx > 0) {
      const prevIdx = activeGroupIdx - 1;
      setActiveGroupIdx(prevIdx);
      setActiveItemIdx(Math.max(0, (groups[prevIdx]?.items?.length || 1) - 1));
    }
  };

  const handlePublishStory = async (e) => {
    e.preventDefault();
    if (!storyText.trim() && !storyFile) {
      showToast('Add a message or photo/video for your story.', 'error');
      return;
    }
    setPublishing(true);
    try {
      const formData = new FormData();
      formData.append('text', storyText);
      formData.append('bgGradient', storyGradient);
      if (storyFile) formData.append('media', storyFile);

      await api.post('/stories', formData);
      showToast('24h Story posted!', 'success');
      setCreateOpen(false);
      setStoryText('');
      setStoryFile(null);
      await loadStories();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteStory = async (storyId) => {
    try {
      await api.delete(`/stories/${storyId}`);
      showToast('Story deleted', 'info');
      setActiveGroupIdx(-1);
      loadStories();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <div
        className="card"
        style={{
          padding: '14px 16px',
          marginBottom: 18,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          overflowX: 'auto',
        }}
      >
        {/* Add Story Button */}
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          style={{
            background: 'none',
            border: 'none',
            color: 'inherit',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            flexShrink: 0,
            width: 70,
          }}
        >
          <div style={{ position: 'relative' }}>
            <Avatar user={user} size={56} />
            <span
              style={{
                position: 'absolute',
                right: -2,
                bottom: -2,
                width: 22,
                height: 22,
                borderRadius: '50%',
                background: 'var(--accent)',
                color: '#fff',
                border: '2px solid var(--bg-secondary)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Plus size={13} />
            </span>
          </div>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Add Story
          </span>
        </button>

        {loading ? (
          [1, 2, 3].map((i) => (
            <div
              key={i}
              className="skeleton"
              style={{ width: 60, height: 60, borderRadius: '50%', flexShrink: 0 }}
            />
          ))
        ) : (
          groups.map((group, idx) => (
            <button
              key={group.author._id}
              type="button"
              onClick={() => {
                setActiveGroupIdx(idx);
                setActiveItemIdx(0);
              }}
              style={{
                background: 'none',
                border: 'none',
                color: 'inherit',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                flexShrink: 0,
                width: 70,
              }}
            >
              <div
                style={{
                  padding: 3,
                  borderRadius: '50%',
                  background: group.hasUnviewed
                    ? 'var(--accent-gradient)'
                    : 'var(--border-strong)',
                }}
              >
                <div
                  style={{
                    border: '2px solid var(--bg-secondary)',
                    borderRadius: '50%',
                  }}
                >
                  <Avatar user={group.author} size={52} />
                </div>
              </div>
              <span
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  maxWidth: 68,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  color: 'var(--text-primary)',
                }}
              >
                {group.author._id === user?._id
                  ? 'Your Story'
                  : group.author.fullName.split(' ')[0]}
              </span>
            </button>
          ))
        )}
      </div>

      {/* Story Viewer Modal */}
      {activeGroup && activeStory && (
        <div
          className="modal-backdrop"
          style={{ background: 'rgba(3, 5, 10, 0.88)', zIndex: 80 }}
          onClick={() => setActiveGroupIdx(-1)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 420,
              height: '82vh',
              maxHeight: 720,
              borderRadius: 24,
              overflow: 'hidden',
              position: 'relative',
              background: activeStory.bgGradient || '#111827',
              boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {/* Background Media */}
            {activeStory.mediaUrl && (
              activeStory.mediaType === 'video' ? (
                <video
                  src={resolveMediaUrl(activeStory.mediaUrl)}
                  autoPlay
                  controls
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              ) : (
                <img
                  src={resolveMediaUrl(activeStory.mediaUrl)}
                  alt="Story media"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              )
            )}

            {/* Subtle top/bottom vignette */}
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                padding: '14px 16px',
                background: 'linear-gradient(180deg, rgba(0,0,0,0.65) 0%, transparent 100%)',
              }}
            >
              {/* Progress Segments */}
              <div style={{ display: 'flex', gap: 5, marginBottom: 12 }}>
                {activeGroup.items.map((item, idx) => (
                  <div
                    key={item._id}
                    style={{
                      flex: 1,
                      height: 3,
                      borderRadius: 999,
                      background:
                        idx <= activeItemIdx ? '#fff' : 'rgba(255,255,255,0.35)',
                    }}
                  />
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar user={activeGroup.author} size={36} />
                  <div>
                    <div style={{ color: '#fff', fontWeight: 700, fontSize: '0.9rem' }}>
                      {activeGroup.author.fullName}
                    </div>
                    <div style={{ color: 'rgba(255,255,255,0.78)', fontSize: '0.75rem' }}>
                      {formatTimeAgo(activeStory.createdAt)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {activeGroup.author._id === user?._id && (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ color: '#fff', padding: 6 }}
                      onClick={() => handleDeleteStory(activeStory._id)}
                      aria-label="Delete story"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ color: '#fff', padding: 6 }}
                    onClick={() => setActiveGroupIdx(-1)}
                    aria-label="Close story"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>
            </div>

            {/* Prev / Next Navigation Arrows */}
            <button
              type="button"
              onClick={goPrevStory}
              aria-label="Previous story"
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 3,
                width: 36,
                height: 36,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(0,0,0,0.45)',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              onClick={goNextStory}
              aria-label="Next story"
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                zIndex: 3,
                width: 36,
                height: 36,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(0,0,0,0.45)',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <ChevronRight size={20} />
            </button>

            {/* Center Text Story */}
            {!activeStory.mediaUrl && activeStory.text && (
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  padding: '0 28px',
                  textAlign: 'center',
                  color: '#fff',
                  fontSize: '1.35rem',
                  fontWeight: 700,
                  lineHeight: 1.45,
                  textShadow: '0 2px 12px rgba(0,0,0,0.35)',
                }}
              >
                {activeStory.text}
              </div>
            )}

            {/* Bottom Caption & Viewers */}
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                padding: '18px 18px',
                background: 'linear-gradient(0deg, rgba(0,0,0,0.75) 0%, transparent 100%)',
                color: '#fff',
              }}
            >
              {activeStory.mediaUrl && activeStory.text && (
                <p style={{ margin: '0 0 8px', fontSize: '0.94rem', lineHeight: 1.45 }}>
                  {activeStory.text}
                </p>
              )}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.78rem',
                  color: 'rgba(255,255,255,0.8)',
                }}
              >
                <Eye size={14} />
                <span>{activeStory.viewers?.length || 0} views · Expires in 24h</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Story Modal */}
      {createOpen && (
        <div className="modal-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="modal-panel" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={18} color="var(--accent)" /> Create 24h Story
              </h3>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setCreateOpen(false)}
                aria-label="Close create story"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handlePublishStory} style={{ padding: 20 }}>
              <div
                style={{
                  height: 220,
                  borderRadius: 18,
                  background: storyPreview ? '#000' : storyGradient,
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'grid',
                  placeItems: 'center',
                  padding: 20,
                  marginBottom: 14,
                }}
              >
                {storyPreview &&
                  (storyFile?.type?.startsWith('video/') ? (
                    <video
                      src={storyPreview}
                      muted
                      autoPlay
                      loop
                      playsInline
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        opacity: 0.78,
                      }}
                    />
                  ) : (
                    <img
                      src={storyPreview}
                      alt="Story preview"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        opacity: 0.78,
                      }}
                    />
                  ))}
                <p
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '1.15rem',
                    textAlign: 'center',
                    margin: 0,
                    textShadow: '0 2px 10px rgba(0,0,0,0.45)',
                  }}
                >
                  {storyText || 'Your story preview appears here...'}
                </p>
              </div>

              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                {STORY_GRADIENTS.map((grad) => (
                  <button
                    key={grad}
                    type="button"
                    onClick={() => setStoryGradient(grad)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: grad,
                      border:
                        storyGradient === grad
                          ? '3px solid var(--text-primary)'
                          : '2px solid transparent',
                    }}
                    aria-label="Choose story gradient"
                  />
                ))}
              </div>

              <textarea
                rows={2}
                className="textarea-field"
                placeholder="Write a quick update or caption..."
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                maxLength={240}
              />

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 14,
                }}
              >
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <ImagePlus size={15} />
                  <span>{storyFile ? storyFile.name.slice(0, 14) : 'Photo / Video'}</span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 25 * 1024 * 1024) {
                        showToast('Story media must be 25MB or smaller.', 'error');
                        e.target.value = '';
                        return;
                      }
                      setStoryFile(file);
                      e.target.value = '';
                    }}
                  />
                </label>

                <button type="submit" className="btn btn-primary" disabled={publishing}>
                  {publishing ? 'Sharing...' : 'Share Story'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
