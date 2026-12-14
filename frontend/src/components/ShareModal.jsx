import { useState } from 'react';
import { Repeat2, X } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';

export default function ShareModal({ post, onClose, onShared }) {
  const { showToast } = useToast();
  const [caption, setCaption] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!post) return null;

  const handleShare = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post(`/posts/${post._id}/share`, { caption });
      showToast('Post shared to your feed!', 'success');
      onShared?.(data.post, data.shareCount);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="section-icon-badge section-icon-badge--sky" style={{ width: 32, height: 32, borderRadius: 10 }}>
              <Repeat2 size={17} strokeWidth={2.2} />
            </span>
            Share Post
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} strokeWidth={2.2} />
          </button>
        </div>

        <form onSubmit={handleShare} style={{ padding: 20 }}>
          <textarea
            rows={3}
            className="textarea-field"
            placeholder="Add your thoughts about this post (optional)..."
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={500}
          />
          <div
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 12,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.86rem',
              color: 'var(--text-secondary)',
            }}
          >
            <strong style={{ color: 'var(--text-primary)' }}>
              @{post.author?.username}
            </strong>
            <p style={{ margin: '4px 0 0', lineHeight: 1.45 }}>
              {post.caption ? post.caption.slice(0, 140) : 'Media post'}
            </p>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Sharing...' : 'Share Now'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
