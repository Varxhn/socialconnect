const jwt = require('jsonwebtoken');
const User = require('../models/User');

let ioInstance = null;
const onlineUsers = new Map(); // userId -> Set<socketId>

function getOnlineUserIds() {
  return Array.from(onlineUsers.keys());
}

function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
}

function emitAll(event, payload) {
  if (!ioInstance) return;
  ioInstance.emit(event, payload);
}

function initSocket(httpServer, allowedOrigin) {
  const { Server } = require('socket.io');
  const corsOrigin =
    typeof allowedOrigin === 'function'
      ? (origin, cb) => cb(null, allowedOrigin(origin))
      : allowedOrigin;

  ioInstance = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace('Bearer ', '');
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'socialconnect_dev_secret');
      const user = await User.findById(decoded.id).select('_id username fullName');
      if (!user) {
        return next(new Error('User not found'));
      }
      socket.userId = user._id.toString();
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const userId = socket.userId;
    socket.join(`user:${userId}`);

    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);
    ioInstance.emit('users:online', getOnlineUserIds());

    socket.on('chat:typing', ({ recipientId, conversationId, isTyping }) => {
      if (!recipientId) return;
      emitToUser(recipientId, 'chat:typing', {
        senderId: userId,
        conversationId,
        isTyping: Boolean(isTyping),
      });
    });

    socket.on('disconnect', async () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          await User.findByIdAndUpdate(userId, { lastSeen: new Date() }).catch(() => {});
        }
      }
      ioInstance.emit('users:online', getOnlineUserIds());
    });
  });

  return ioInstance;
}

module.exports = { initSocket, emitToUser, emitAll, getOnlineUserIds };
