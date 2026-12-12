const Notification = require('../models/Notification');
const { emitToUser } = require('../config/socket');

async function createAndEmitNotification({ recipient, sender, type, post = null, message }) {
  if (!recipient || !sender) return null;
  if (recipient.toString() === sender.toString()) return null;

  const notification = await Notification.create({
    recipient,
    sender,
    type,
    post,
    message,
  });

  const populated = await Notification.findById(notification._id)
    .populate('sender', 'fullName username avatar isVerified')
    .populate('post', 'caption media');

  emitToUser(recipient, 'notification:new', populated);
  return populated;
}

module.exports = { createAndEmitNotification };
