import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Heart,
  MessageCircle,
  UserPlus,
  Repeat2,
  Mail,
  CheckCheck,
} from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { formatTimeAgo } from '../hooks/useTimeAgo';

const TYPE_META = {
  like: { icon: Heart, color: 'var(--like-color)' },
  comment: { icon: MessageCircle, color: 'var(--accent)' },
  follow: { icon: UserPlus, color: 'var(--success)' },
  share: { icon: Repeat2, color: '#38bdf8' },
  message: { icon: Mail, color: '#f59e0b' },
};

export default function NotificationsPage() {
  const { socket, setUnreadNotifications } = useSocket() || {};
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadNotifications?.(data.unreadCount || 0);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (notif) => {
      setNotifications((prev) => [notif, ...prev]);
    };
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket]);

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifications?.(0);
      showToast('All notifications marked as read', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleOpenNotification = async (notif) => {
    if (!notif.isRead) {
      try {
        await api.patch(`/notifications/${notif._id}/read`);
        setNotifications((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        setUnreadNotifications?.((c) => Math.max(0, c - 1));
      } catch (_) {
        // ignore
      }
    }

    if (notif.type === 'message') {
      navigate('/messages');
    } else if (notif.post?._id || notif.post) {
      navigate(`/posts/${notif.post._id || notif.post}`);
    } else if (notif.sender?.username) {
      navigate(`/profile/${notif.sender.username}`);
    }
  };

  return (
    <div style={{ maxWidth: 660, margin: '0 auto' }}>
      <div
        className="card"
        style={{
          padding: 18,
          marginBottom: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Bell size={20} color="var(--accent)" />
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>Notifications</h2>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleMarkAllRead}
          disabled={notifications.every((n) => n.isRead)}
        >
          <CheckCheck size={15} />
          <span>Mark all read</span>
        </button>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: 58, borderRadius: 12 }} />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div style={{ padding: 42, textAlign: 'center', color: 'var(--text-muted)' }}>
            No notifications yet. When people interact with your posts or follow you, updates appear here in real time.
          </div>
        ) : (
          notifications.map((notif) => {
            const meta = TYPE_META[notif.type] || TYPE_META.like;
            const Icon = meta.icon;
            return (
              <button
                key={notif._id}
                type="button"
                onClick={() => handleOpenNotification(notif)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '14px 18px',
                  border: 'none',
                  borderBottom: '1px solid var(--border-subtle)',
                  background: notif.isRead ? 'transparent' : 'var(--accent-soft)',
                  color: 'inherit',
                  textAlign: 'left',
                  transition: 'background-color 0.18s ease',
                }}
              >
                <div style={{ position: 'relative' }}>
                  <Avatar user={notif.sender} size={42} />
                  <span
                    style={{
                      position: 'absolute',
                      right: -3,
                      bottom: -3,
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: 'var(--bg-secondary)',
                      display: 'grid',
                      placeItems: 'center',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <Icon size={11} color={meta.color} />
                  </span>
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.92rem', lineHeight: 1.4 }}>{notif.message}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {formatTimeAgo(notif.createdAt)}
                  </div>
                </div>

                {!notif.isRead && (
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: '50%',
                      background: 'var(--accent)',
                      flexShrink: 0,
                    }}
                  />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
