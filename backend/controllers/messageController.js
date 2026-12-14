const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { uploadMediaFile } = require('../config/cloudinary');
const { emitToUser } = require('../config/socket');

async function getConversations(req, res, next) {
  try {
    const conversations = await Conversation.find({
      participants: req.user._id,
    })
      .populate('participants', 'fullName username avatar isVerified lastSeen')
      .populate({
        path: 'lastMessage',
        populate: { path: 'sender', select: 'fullName username avatar' },
      })
      .sort({ updatedAt: -1 });

    return res.json({ conversations });
  } catch (err) {
    next(err);
  }
}

async function getOrCreateConversation(req, res, next) {
  try {
    const { recipientId } = req.body || {};
    if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
      return res.status(400).json({ message: 'Valid recipient ID is required.' });
    }
    if (recipientId === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot start a conversation with yourself.' });
    }

    const recipient = await User.findById(recipientId).select('_id');
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient user not found.' });
    }

    let conversation = await Conversation.findOne({
      participants: { $all: [req.user._id, recipientId], $size: 2 },
    })
      .populate('participants', 'fullName username avatar isVerified lastSeen')
      .populate({
        path: 'lastMessage',
        populate: { path: 'sender', select: 'fullName username avatar' },
      });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [req.user._id, recipientId],
        unreadCounts: {
          [req.user._id.toString()]: 0,
          [recipientId.toString()]: 0,
        },
      });
      conversation = await Conversation.findById(conversation._id)
        .populate('participants', 'fullName username avatar isVerified lastSeen');
    }

    return res.json({ conversation });
  } catch (err) {
    next(err);
  }
}

async function getMessages(req, res, next) {
  try {
    const { conversationId } = req.params;
    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    const isParticipant = conversation.participants.some(
      (id) => id.toString() === req.user._id.toString()
    );
    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied to this conversation.' });
    }

    const messages = await Message.find({ conversationId })
      .populate('sender', 'fullName username avatar')
      .sort({ createdAt: 1 });

    // Mark incoming messages as read
    await Message.updateMany(
      {
        conversationId,
        recipient: req.user._id,
        readBy: { $ne: req.user._id },
      },
      { $addToSet: { readBy: req.user._id } }
    );

    conversation.unreadCounts.set(req.user._id.toString(), 0);
    await conversation.save();

    const partnerId = conversation.participants.find(
      (id) => id.toString() !== req.user._id.toString()
    );
    if (partnerId) {
      await Notification.updateMany(
        {
          recipient: req.user._id,
          sender: partnerId,
          type: 'message',
          isRead: false,
        },
        { isRead: true }
      );
    }

    return res.json({ messages });
  } catch (err) {
    next(err);
  }
}

async function sendMessage(req, res, next) {
  try {
    const { recipientId, conversationId, text = '' } = req.body || {};
    if (typeof text !== 'string') {
      return res.status(400).json({ message: 'Invalid message text.' });
    }
    const file = req.file;

    if (!text.trim() && !file) {
      return res.status(400).json({ message: 'Message text or media is required.' });
    }

    let conversation = null;
    let targetRecipientId = recipientId;

    if (conversationId) {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        return res.status(400).json({ message: 'Invalid conversation ID.' });
      }
      conversation = await Conversation.findById(conversationId);
      if (!conversation) {
        return res.status(404).json({ message: 'Conversation not found.' });
      }
      const isMember = conversation.participants.some(
        (id) => id.toString() === req.user._id.toString()
      );
      if (!isMember) {
        return res.status(403).json({ message: 'Not a participant in this conversation.' });
      }
      targetRecipientId = conversation.participants
        .find((id) => id.toString() !== req.user._id.toString())
        ?.toString();
      if (!targetRecipientId) {
        return res.status(400).json({ message: 'Conversation has no valid recipient.' });
      }
    } else if (targetRecipientId) {
      if (!mongoose.Types.ObjectId.isValid(targetRecipientId)) {
        return res.status(400).json({ message: 'Invalid recipient ID.' });
      }
      if (targetRecipientId === req.user._id.toString()) {
        return res.status(400).json({ message: 'Cannot send a message to yourself.' });
      }
      const recipientExists = await User.findById(targetRecipientId).select('_id');
      if (!recipientExists) {
        return res.status(404).json({ message: 'Recipient user not found.' });
      }
      conversation = await Conversation.findOne({
        participants: { $all: [req.user._id, targetRecipientId], $size: 2 },
      });
      if (!conversation) {
        conversation = await Conversation.create({
          participants: [req.user._id, targetRecipientId],
          unreadCounts: {
            [req.user._id.toString()]: 0,
            [targetRecipientId.toString()]: 0,
          },
        });
      }
    } else {
      return res.status(400).json({ message: 'Conversation or recipient is required.' });
    }

    let media = { url: '', type: '' };
    if (file) {
      const uploaded = await uploadMediaFile(file, 'socialconnect/messages');
      media = { url: uploaded.url, type: uploaded.type };
    }

    const message = await Message.create({
      conversationId: conversation._id,
      sender: req.user._id,
      recipient: targetRecipientId,
      text: text.trim(),
      media,
      readBy: [req.user._id],
    });

    if (!conversation.unreadCounts) {
      conversation.unreadCounts = new Map();
    }
    const prevUnread = conversation.unreadCounts.get(targetRecipientId.toString()) || 0;
    conversation.lastMessage = message._id;
    conversation.unreadCounts.set(targetRecipientId.toString(), prevUnread + 1);
    conversation.unreadCounts.set(req.user._id.toString(), 0);
    await conversation.save();

    const populatedMessage = await Message.findById(message._id).populate(
      'sender',
      'fullName username avatar'
    );

    const populatedConversation = await Conversation.findById(conversation._id)
      .populate('participants', 'fullName username avatar isVerified lastSeen')
      .populate({
        path: 'lastMessage',
        populate: { path: 'sender', select: 'fullName username avatar' },
      });

    emitToUser(targetRecipientId, 'message:new', {
      message: populatedMessage,
      conversation: populatedConversation,
    });
    emitToUser(req.user._id, 'conversation:updated', {
      conversation: populatedConversation,
    });

    return res.status(200).json({
      message: populatedMessage,
      conversation: populatedConversation,
    });
  } catch (err) {
    next(err);
  }
}

async function markConversationRead(req, res, next) {
  try {
    const { conversationId } = req.params;
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found.' });
    }

    await Message.updateMany(
      {
        conversationId,
        recipient: req.user._id,
        readBy: { $ne: req.user._id },
      },
      { $addToSet: { readBy: req.user._id } }
    );

    conversation.unreadCounts.set(req.user._id.toString(), 0);
    await conversation.save();

    const partnerId = conversation.participants.find(
      (id) => id.toString() !== req.user._id.toString()
    );
    if (partnerId) {
      await Notification.updateMany(
        {
          recipient: req.user._id,
          sender: partnerId,
          type: 'message',
          isRead: false,
        },
        { isRead: true }
      );
    }

    return res.json({ message: 'Conversation marked as read.' });
  } catch (err) {
    next(err);
  }
}

async function toggleMessageReaction(req, res, next) {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body || {};
    const allowed = ['❤️', '😂', '😮', '😢', '😡', '👍', '🔥', '👏'];
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({ message: 'Invalid message ID.' });
    }
    if (typeof emoji !== 'string' || !allowed.includes(emoji)) {
      return res.status(400).json({ message: 'Invalid reaction emoji.' });
    }

    const msg = await Message.findById(messageId);
    if (!msg) {
      return res.status(404).json({ message: 'Message not found.' });
    }

    const userId = req.user._id.toString();
    const isParticipant =
      msg.sender.toString() === userId || msg.recipient.toString() === userId;
    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied to this message.' });
    }

    const idx = (msg.reactions || []).findIndex((r) => r.user.toString() === userId);
    if (idx !== -1) {
      if (msg.reactions[idx].emoji === emoji) {
        msg.reactions.splice(idx, 1);
      } else {
        msg.reactions[idx].emoji = emoji;
      }
    } else {
      msg.reactions.push({ user: req.user._id, emoji });
    }

    await msg.save();

    const payload = {
      messageId: msg._id.toString(),
      conversationId: msg.conversationId.toString(),
      reactions: msg.reactions,
    };
    emitToUser(msg.sender, 'message:reacted', payload);
    emitToUser(msg.recipient, 'message:reacted', payload);

    return res.json(payload);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getConversations,
  getOrCreateConversation,
  getMessages,
  sendMessage,
  markConversationRead,
  toggleMessageReaction,
};
