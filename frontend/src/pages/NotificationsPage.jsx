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
  CheckCheck,
  RefreshCw,
  BadgeCheck,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import { formatTimeAgo } from '../hooks/useTimeAgo';

const TYPE_META = {
  like: { icon: Heart, badgeClass: 'section-icon-badge--rose' },
  comment: { icon: MessageCircle, badgeClass: '' },
  follow: { icon: UserPlus, badgeClass: 'section-icon-badge--emerald' },
  share: { icon: Repeat2, badgeClass: 'section-icon-badge--sky' },
};

function groupNotificationsByTime(list) {
  const now = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const oneWeekMs = 7 * oneDayMs;

  const groups = [
    { key: 'today', label: 'Today', items: [] },
    { key: 'week', label: 'This Week', items: [] },
    { key: 'earlier', label: 'Earlier', items: [] },
  ];

  list.forEach((item) => {
    const age = now - new Date(item.createdAt).getTime();
    if (age <= oneDayMs) groups[0].items.push(item);
    else if (age <= oneWeekMs) groups[1].items.push(item);
    else groups[2].items.push(item);
  });

  return groups.filter((g) => g.items.length > 0);
}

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

  const [notifications, setNotifications] = useState(
    liveNotifications.filter((n) => n.type !== 'message')
  );
  const [loading, setLoading] = useState(liveNotifications.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);

  useEffect(() => {
    setNotifications(liveNotifications.filter((n) => n.type !== 'message'));
  }, [liveNotifications]);

  const loadNotifications = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const { data } = await api.get('/notifications', { skipCache: true });
        const list = (data.notifications || []).filter((n) => n.type !== 'message');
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

    if (notif.post?._id || notif.post) {
      navigate(`/posts/${notif.post._id || notif.post}`);
    } else if (notif.sender?.username) {
      navigate(`/profile/${notif.sender.username}`);
    }
  };

  const displayedNotifications = useMemo(() => {
    if (unreadOnly) {
      return notifications.filter((n) => !n.isRead);
    }
    return notifications;
  }, [notifications, unreadOnly]);

  const grouped = useMemo(
    () => groupNotificationsByTime(displayedNotifications),
    [displayedNotifications]
  );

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
            <div className="section-icon-badge section-icon-badge--rose">
              <Bell size={19} strokeWidth={2.2} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
                  Notifications
                </h2>
                {unreadNotifications > 0 && (
                  <span
                    className="nav-badge"
                    style={{ marginLeft: 0, border: 'none', padding: '0 8px' }}
                  >
                    {unreadNotifications} new
                  </span>
                )}
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Likes, comments, shares, and new followers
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
                <span>Alerts On</span>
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
                <span>Blocked</span>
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

        {/* Simple All / Unread Toggle */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${!unreadOnly ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setUnreadOnly(false)}
          >
            All Activity ({notifications.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm ${unreadOnly ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setUnreadOnly(true)}
          >
            <span>Unread</span>
            {unreadNotifications > 0 && (
              <span
                className="nav-badge"
                style={{
                  marginLeft: 2,
                  minWidth: 18,
                  height: 18,
                  fontSize: '0.68rem',
                  border: 'none',
                }}
              >
                {unreadNotifications}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: 58, borderRadius: 12 }} />
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <div style={{ padding: 42, textAlign: 'center', color: 'var(--text-muted)' }}>
            {unreadOnly
              ? 'You are all caught up — no unread notifications.'
              : 'No notifications yet. When people like, comment, share, or follow you, updates appear here like Instagram.'}
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.key}>
              <div
                style={{
                  padding: '10px 18px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: 'var(--text-muted)',
                  background: 'var(--bg-elevated)',
                  borderBottom: '1px solid var(--border-subtle)',
                }}
              >
                {group.label}
              </div>

              {group.items.map((notif) => {
                const meta = TYPE_META[notif.type] || TYPE_META.like;
                const Icon = meta.icon;
                const postThumb = notif.post?.media?.[0];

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
                      padding: '13px 18px',
                      border: 'none',
                      borderBottom: '1px solid var(--border-subtle)',
                      background: notif.isRead ? 'transparent' : 'var(--accent-soft)',
                      color: 'inherit',
                      textAlign: 'left',
                      transition: 'background-color 0.18s ease',
                    }}
                  >
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      <Avatar user={notif.sender} size={44} />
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
                      <div
                        style={{
                          fontSize: '0.91rem',
                          lineHeight: 1.4,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 5,
                          flexWrap: 'wrap',
                        }}
                      >
                        <span>{notif.message}</span>
                        {notif.sender?.isVerified && (
                          <BadgeCheck size={14} color="var(--accent)" />
                        )}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>
                        {formatTimeAgo(notif.createdAt)}
                      </div>
                    </div>

                    {!notif.isRead && (
                      <span
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: '50%',
                          background: 'var(--like-color)',
                          boxShadow: '0 0 8px rgba(251, 57, 88, 0.55)',
                          flexShrink: 0,
                        }}
                      />
                    )}

                    {postThumb ? (
                      postThumb.type === 'video' ? (
                        <video
                          src={resolveMediaUrl(postThumb.url)}
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 10,
                            objectFit: 'cover',
                            flexShrink: 0,
                            border: '1px solid var(--border-subtle)',
                          }}
                        />
                      ) : (
                        <img
                          src={resolveMediaUrl(postThumb.url)}
                          alt="Post preview"
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 10,
                            objectFit: 'cover',
                            flexShrink: 0,
                            border: '1px solid var(--border-subtle)',
                          }}
                        />
                      )
                    ) : notif.type === 'follow' ? (
                      <span
                        className="count-pill"
                        style={{ fontSize: '0.74rem', padding: '4px 10px', flexShrink: 0 }}
                      >
                        Profile
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
