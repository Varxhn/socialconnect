import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import api from '../services/api';

const SocketContext = createContext(null);
const BASE_TITLE = 'SocialConnect — Share Moments, Spark Conversations';

function getNotificationPermissionState() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [browserNotifPermission, setBrowserNotifPermission] = useState(
    getNotificationPermissionState
  );

  const seenNotifIdsRef = useRef(new Set());
  const seenMsgIdsRef = useRef(new Set());
  const initializedSyncRef = useRef(false);

  const showDesktopNotification = useCallback((title, body, targetPath = '/notifications', tag) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (window.Notification.permission !== 'granted') return;
    try {
      const n = new window.Notification(title, {
        body,
        tag: tag || `sc-${Date.now()}`,
      });
      n.onclick = () => {
        window.focus();
        window.dispatchEvent(new CustomEvent('sc:navigate', { detail: targetPath }));
        n.close();
      };
    } catch (_) {
      // ignore desktop notification failure in restricted browsers
    }
  }, []);

  const requestBrowserNotifPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserNotifPermission('unsupported');
      showToast('Desktop notifications are not supported in this browser.', 'info');
      return 'unsupported';
    }
    try {
      const result = await window.Notification.requestPermission();
      setBrowserNotifPermission(result);
      if (result === 'granted') {
        showToast('Desktop notifications enabled!', 'success');
        showDesktopNotification(
          'SocialConnect Alerts Enabled',
          'You will now get instant notifications for likes, comments, follows, shares, and messages.',
          '/notifications',
          'sc-permission-granted'
        );
      } else if (result === 'denied') {
        showToast(
          'Notifications are blocked by your browser. Allow them in site settings (lock icon near the URL bar).',
          'error'
        );
      }
      return result;
    } catch (_) {
      return getNotificationPermissionState();
    }
  }, [showToast, showDesktopNotification]);

  const syncUnreadCounts = useCallback(async () => {
    if (!token || !user?._id) return;
    try {
      const [notifRes, convoRes] = await Promise.all([
        api.get('/notifications', { skipCache: true }),
        api.get('/messages/conversations', { skipCache: true }),
      ]);

      const fetchedNotifs = (notifRes.data.notifications || []).filter(
        (n) => n.type !== 'message'
      );
      setNotifications(fetchedNotifs);
      setUnreadNotifications(notifRes.data.unreadCount || 0);

      const conversations = convoRes.data.conversations || [];
      const totalMsgUnread = conversations.reduce((acc, c) => {
        const count = c.unreadCounts?.[user._id] || 0;
        return acc + count;
      }, 0);
      setUnreadMessages(totalMsgUnread);

      if (!initializedSyncRef.current) {
        fetchedNotifs.forEach((n) => seenNotifIdsRef.current.add(n._id));
        conversations.forEach((c) => {
          if (c.lastMessage?._id) seenMsgIdsRef.current.add(c.lastMessage._id);
        });
        initializedSyncRef.current = true;
      } else {
        const newlyArrived = fetchedNotifs.filter(
          (n) => !n.isRead && !seenNotifIdsRef.current.has(n._id)
        );
        newlyArrived.forEach((n) => seenNotifIdsRef.current.add(n._id));

        if (newlyArrived.length > 0) {
          const newest = newlyArrived[0];
          showToast(newest.message, 'info');
          showDesktopNotification(
            'SocialConnect',
            newest.message,
            '/notifications',
            newest._id
          );
        }

        const newUnreadConvo = conversations.find((c) => {
          const unread = c.unreadCounts?.[user._id] || 0;
          const msgId = c.lastMessage?._id;
          const senderId = c.lastMessage?.sender?._id || c.lastMessage?.sender;
          return (
            unread > 0 &&
            msgId &&
            !seenMsgIdsRef.current.has(msgId) &&
            senderId !== user._id
          );
        });

        conversations.forEach((c) => {
          if (c.lastMessage?._id) seenMsgIdsRef.current.add(c.lastMessage._id);
        });

        if (newUnreadConvo && !window.location.pathname.startsWith('/messages')) {
          const senderName = newUnreadConvo.lastMessage?.sender?.fullName || 'Someone';
          const preview = newUnreadConvo.lastMessage?.text
            ? `: ${newUnreadConvo.lastMessage.text.slice(0, 60)}`
            : ' sent an attachment';
          const alertText = `${senderName}${preview}`;
          showToast(alertText, 'info');
          showDesktopNotification(
            `New Message · ${senderName}`,
            newUnreadConvo.lastMessage?.text || 'Sent an attachment',
            `/messages?conversation=${newUnreadConvo._id}`,
            newUnreadConvo.lastMessage?._id
          );
        }
      }
    } catch (_) {
      // ignore transient sync failures
    }
  }, [token, user?._id, showToast, showDesktopNotification]);

  useEffect(() => {
    const total = unreadNotifications + unreadMessages;
    document.title = total > 0 ? `(${total > 99 ? '99+' : total}) ${BASE_TITLE}` : BASE_TITLE;
    return () => {
      document.title = BASE_TITLE;
    };
  }, [unreadNotifications, unreadMessages]);

  useEffect(() => {
    if (!token || !user?._id) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      setOnlineUserIds([]);
      setNotifications([]);
      setUnreadNotifications(0);
      setUnreadMessages(0);
      seenNotifIdsRef.current.clear();
      seenMsgIdsRef.current.clear();
      initializedSyncRef.current = false;
      return;
    }

    setBrowserNotifPermission(getNotificationPermissionState());
    syncUnreadCounts();

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        syncUnreadCounts();
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    const shouldEnableSocket =
      import.meta.env.DEV || Boolean(import.meta.env.VITE_SOCKET_URL);

    if (!shouldEnableSocket) {
      // Single-project serverless deployment (e.g. Vercel): poll quietly while tab is visible
      const interval = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          syncUnreadCounts();
        }
      }, 5000);
      return () => {
        window.clearInterval(interval);
        window.removeEventListener('focus', handleFocusOrVisible);
        document.removeEventListener('visibilitychange', handleFocusOrVisible);
      };
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL || '/';
    const s = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    s.on('users:online', (ids) => {
      setOnlineUserIds(ids || []);
    });

    s.on('notification:new', (notif) => {
      if (!notif?._id) return;
      seenNotifIdsRef.current.add(notif._id);
      setNotifications((prev) => [notif, ...prev.filter((item) => item._id !== notif._id)]);
      if (notif.type !== 'message') {
        setUnreadNotifications((prev) => prev + 1);
        showToast(notif.message, 'info');
        showDesktopNotification('SocialConnect', notif.message, '/notifications', notif._id);
      }
    });

    s.on('message:new', (payload) => {
      if (payload?.message?._id) {
        seenMsgIdsRef.current.add(payload.message._id);
      }
      setUnreadMessages((prev) => prev + 1);
      const senderName = payload?.message?.sender?.fullName || 'Someone';
      if (!window.location.pathname.startsWith('/messages')) {
        const msgText = `New message from ${senderName}`;
        showToast(msgText, 'info');
        showDesktopNotification(
          'New Message · SocialConnect',
          msgText,
          '/messages',
          payload?.message?._id
        );
      }
    });

    s.on('connect_error', () => {
      // Prevent noisy unhandled socket connection errors on session transitions
    });

    setSocket(s);

    return () => {
      s.disconnect();
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [token, user?._id, syncUnreadCounts, showToast, showDesktopNotification]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        onlineUserIds,
        notifications,
        setNotifications,
        unreadNotifications,
        setUnreadNotifications,
        unreadMessages,
        setUnreadMessages,
        syncUnreadCounts,
        browserNotifPermission,
        requestBrowserNotifPermission,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
