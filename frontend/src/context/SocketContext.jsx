import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import api from '../services/api';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, user } = useAuth();
  const { showToast } = useToast();
  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const syncUnreadCounts = useCallback(async () => {
    if (!token || !user?._id) return;
    try {
      const [notifRes, convoRes] = await Promise.all([
        api.get('/notifications'),
        api.get('/messages/conversations'),
      ]);
      setUnreadNotifications(notifRes.data.unreadCount || 0);
      const totalMsgUnread = (convoRes.data.conversations || []).reduce((acc, c) => {
        const count = c.unreadCounts?.[user._id] || 0;
        return acc + count;
      }, 0);
      setUnreadMessages(totalMsgUnread);
    } catch (_) {
      // ignore initial sync failure
    }
  }, [token, user?._id]);

  useEffect(() => {
    if (!token || !user?._id) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      setOnlineUserIds([]);
      setUnreadNotifications(0);
      setUnreadMessages(0);
      return;
    }

    syncUnreadCounts();

    const shouldEnableSocket =
      import.meta.env.DEV || Boolean(import.meta.env.VITE_SOCKET_URL);

    if (!shouldEnableSocket) {
      // Single-project serverless deployment (e.g. Vercel): poll unread counts quietly
      const interval = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          syncUnreadCounts();
        }
      }, 15000);
      return () => window.clearInterval(interval);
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
      if (notif?.type !== 'message') {
        setUnreadNotifications((prev) => prev + 1);
        showToast(notif.message, 'info');
      }
    });

    s.on('message:new', (payload) => {
      setUnreadMessages((prev) => prev + 1);
      const senderName = payload?.message?.sender?.fullName || 'Someone';
      if (!window.location.pathname.startsWith('/messages')) {
        showToast(`New message from ${senderName}`, 'info');
      }
    });

    s.on('connect_error', () => {
      // Prevent noisy unhandled socket connection errors on session transitions
    });

    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, [token, user?._id, syncUnreadCounts, showToast]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        onlineUserIds,
        unreadNotifications,
        setUnreadNotifications,
        unreadMessages,
        setUnreadMessages,
        syncUnreadCounts,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
