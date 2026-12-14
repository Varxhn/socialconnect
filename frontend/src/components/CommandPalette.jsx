import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Home,
  Compass,
  Repeat2,
  Bell,
  MessageCircle,
  User,
  PlusSquare,
  Sun,
  Moon,
  Hash,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Avatar from './Avatar';

export default function CommandPalette({ isOpen, onClose, onOpenComposer }) {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [people, setPeople] = useState([]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else onOpenComposer?.('__OPEN_PALETTE__');
      } else if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, onOpenComposer]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      api
        .get('/users/search', { params: { q: query.trim(), limit: 5 } })
        .then(({ data }) => {
          if (active) setPeople(data.users || []);
        })
        .catch(() => {});
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, query]);

  if (!isOpen) return null;

  const go = (path) => {
    onClose();
    navigate(path);
  };

  const quickActions = [
    { label: 'Create a new post', icon: PlusSquare, action: () => { onClose(); onOpenComposer?.('post'); } },
    {
      label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`,
      icon: theme === 'dark' ? Sun : Moon,
      action: () => { toggleTheme(); onClose(); },
    },
    { label: 'Go to Home Feed', icon: Home, action: () => go('/') },
    { label: 'Explore Community', icon: Compass, action: () => go('/explore') },
    { label: 'My Shared Posts', icon: Repeat2, action: () => go('/shared') },
    { label: 'View Notifications', icon: Bell, action: () => go('/notifications') },
    { label: 'Open Messages', icon: MessageCircle, action: () => go('/messages') },
    { label: 'My Profile', icon: User, action: () => go(`/profile/${user?.username}`) },
  ].filter((item) => item.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ alignItems: 'flex-start', paddingTop: '12vh' }}>
      <div className="modal-panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '14px 16px',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <Search size={18} color="var(--accent)" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to people, pages, #tags, or actions..."
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              color: 'var(--text-primary)',
              outline: 'none',
              fontSize: '0.98rem',
            }}
          />
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close palette">
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: 12, maxHeight: 380, overflowY: 'auto' }}>
          {query.trim().startsWith('#') && query.trim().length > 1 && (
            <button
              type="button"
              className="nav-item"
              onClick={() => go(`/explore?tag=${encodeURIComponent(query.trim().slice(1))}`)}
            >
              <Hash size={17} color="var(--accent)" />
              <span>Search hashtag {query.trim()}</span>
            </button>
          )}

          {people.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                  padding: '4px 10px',
                }}
              >
                People
              </div>
              {people.map((person) => (
                <button
                  key={person._id}
                  type="button"
                  className="nav-item"
                  style={{ padding: '8px 10px' }}
                  onClick={() => go(`/profile/${person.username}`)}
                >
                  <Avatar user={person} size={30} />
                  <span>{person.fullName}</span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    @{person.username}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div>
            <div
              style={{
                fontSize: '0.74rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                color: 'var(--text-muted)',
                padding: '4px 10px',
              }}
            >
              Quick Actions
            </div>
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  className="nav-item"
                  style={{ padding: '9px 10px' }}
                  onClick={item.action}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
