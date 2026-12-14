const express = require('express');
const {
  getFeedPosts,
  getTrendingTags,
  getUserPosts,
  getMySharedPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  toggleLike,
  toggleReaction,
  votePoll,
  addComment,
  deleteComment,
  sharePost,
  toggleSavePost,
} = require('../controllers/postController');
const { protect, optionalAuth } = require('../middleware/auth');
const { publicCache } = require('../middleware/cacheHeaders');
const upload = require('../middleware/upload');

const router = express.Router();

router.get('/', optionalAuth, getFeedPosts);
router.get('/trending/tags', publicCache(60, 300), getTrendingTags);
router.get('/shared', protect, getMySharedPosts);
router.get('/user/:identifier', optionalAuth, getUserPosts);
router.get('/:id', optionalAuth, getPostById);

router.post('/', protect, upload.array('media', 6), createPost);
router.put('/:id', protect, upload.array('media', 6), updatePost);
router.delete('/:id', protect, deletePost);

router.post('/:id/like', protect, toggleLike);
router.post('/:id/react', protect, toggleReaction);
router.post('/:id/poll/vote', protect, votePoll);
router.post('/:id/comments', protect, addComment);
router.delete('/:id/comments/:commentId', protect, deleteComment);
router.post('/:id/share', protect, sharePost);
router.post('/:id/save', protect, toggleSavePost);

module.exports = router;
