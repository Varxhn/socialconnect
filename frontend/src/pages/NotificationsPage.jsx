import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BellRing,
  BellOff,
  Heart,
  MessageCircle,
  UserPlus,
  Repeat2,
  Mail,
  CheckCheck,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { formatTimeAgo } from '../hooks/useTimeAgo';

const TYPE_META = {
  like: { icon: Heart, badgeClass: 'section-icon-badge--rose' },
  comment: { icon: MessageCircle, badgeClass: '' },
  follow: { icon: UserPlus, badgeClass: 'section-icon-badge--emerald' },
  share: { icon: Repeat2, badgeClass: 'section-icon-badge--sky' },
  message: { icon: Mail, badgeClass: 'section-icon-badge--amber' },
};

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'social', label: 'Activity' },
  { id: 'message', label: 'Messages' },
];

export default function NotificationsPage() {
  const {
    notifications: liveNotifications = [],
    setNotifications: setLiveNotifications,
    unreadNotifications = 0,
    setUnreadNotifications,
    browserNotifPermission = 'unsupported',
    requestBrowserNotifPermission,
  } = useSocket() || {};
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState(liveNotifications);
  const [loading, setLoading] = useState(liveNotifications.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');

  useEffect(() => {
    if (liveNotifications.length > 0) {
      setNotifications(liveNotifications);
    }
  }, [liveNotifications]);

  const loadNotifications = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const { data } = await api.get('/notifications', { skipCache: true });
        const list = data.notifications || [];
        setNotifications(list);
        setLiveNotifications?.(list);
        setUnreadNotifications?.(data.unreadCount || 0);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [setLiveNotifications, setUnreadNotifications, showToast]
  );

  useEffect(() => {
    loadNotifications({ silent: liveNotifications.length > 0 });
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      const next = notifications.map((n) => ({ ...n, isRead: true }));
      setNotifications(next);
      setLiveNotifications?.(next);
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
        const next = notifications.map((n) =>
          n._id === notif._id ? { ...n, isRead: true } : n
        );
        setNotifications(next);
        setLiveNotifications?.(next);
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

  const filteredNotifications = useMemo(() => {
    if (activeFilter === 'unread') {
      return notifications.filter((n) => !n.isRead);
    }
    if (activeFilter === 'social') {
      return notifications.filter((n) => n.type !== 'message');
    }
    if (activeFilter === 'message') {
      return notifications.filter((n) => n.type === 'message');
    }
    return notifications;
  }, [notifications, activeFilter]);

  return (
    <div style={{ maxWidth: 660, margin: '0 auto' }}>
      <div
        className="card"
        style={{
          padding: 18,
          marginBottom: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="section-icon-badge">
              <Bell size={19} strokeWidth={2.2} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
                  Notifications
                </h2>
                {unreadNotifications > 0 && (
                  <span className="count-pill">{unreadNotifications} unread</span>
                )}
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Likes, comments, follows, shares, and direct messages
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {browserNotifPermission === 'default' && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => requestBrowserNotifPermission?.()}
              >
                <BellRing size={15} strokeWidth={2.2} />
                <span>Enable Desktop Alerts</span>
              </button>
            )}
            {browserNotifPermission === 'granted' && (
              <span
                className="count-pill"
                style={{
                  background: 'rgba(34, 197, 94, 0.14)',
                  borderColor: 'rgba(34, 197, 94, 0.28)',
                  color: 'var(--success)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                }}
              >
                <BellRing size={13} strokeWidth={2.2} />
                <span>Desktop Alerts On</span>
              </span>
            )}
            {browserNotifPermission === 'denied' && (
              <span
                className="count-pill"
                style={{
                  background: 'rgba(239, 68, 68, 0.12)',
                  borderColor: 'rgba(239, 68, 68, 0.26)',
                  color: 'var(--danger)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                }}
                title="Allow notifications in your browser's site settings"
              >
                <BellOff size={13} strokeWidth={2.2} />
                <span>Alerts Blocked in Browser</span>
              </span>
            )}

            <button
              type="button"
              className="icon-btn"
              onClick={() => loadNotifications({ silent: true })}
              aria-label="Refresh notifications"
              title="Refresh"
              disabled={refreshing}
            >
              <RefreshCw
                size={15}
                strokeWidth={2.2}
                style={refreshing ? { opacity: 0.6 } : undefined}
              />
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleMarkAllRead}
              disabled={notifications.every((n) => n.isRead)}
            >
              <CheckCheck size={15} strokeWidth={2.2} />
              <span>Mark all read</span>
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`btn btn-sm ${activeFilter === f.id ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: 58, borderRadius: 12 }} />
            ))}
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div style={{ padding: 42, textAlign: 'center', color: 'var(--text-muted)' }}>
            {activeFilter === 'unread'
              ? 'You are all caught up — no unread notifications.'
              : 'No notifications yet. When people interact with your posts, message you, or follow you, updates appear here automatically.'}
          </div>
        ) : (
          filteredNotifications.map((notif) => {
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
                    className={`section-icon-badge ${meta.badgeClass}`}
                    style={{
                      position: 'absolute',
                      right: -4,
                      bottom: -4,
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
                    }}
                  >
                    <Icon size={11} strokeWidth={2.4} />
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
