const express = require('express');
const {
  getConversations,
  getOrCreateConversation,
  getMessages,
  sendMessage,
  markConversationRead,
  toggleMessageReaction,
} = require('../controllers/messageController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router.get('/conversations', getConversations);
router.post('/conversations', getOrCreateConversation);
router.get('/:conversationId', getMessages);
router.patch('/:conversationId/read', markConversationRead);
router.post('/:messageId/react', toggleMessageReaction);
router.post('/', upload.single('media'), sendMessage);

module.exports = router;
