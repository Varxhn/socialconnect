const express = require('express');
const {
  getUserProfile,
  updateProfile,
  updateMood,
  toggleFollow,
  searchUsers,
  getSuggestedUsers,
  getSavedPosts,
} = require('../controllers/userController');
const { protect, optionalAuth } = require('../middleware/auth');
const { noStore } = require('../middleware/cacheHeaders');
const upload = require('../middleware/upload');

const router = express.Router();

router.get('/search', protect, searchUsers);
router.get('/suggestions', protect, getSuggestedUsers);
router.get('/saved', protect, noStore, getSavedPosts);
router.patch('/mood', protect, updateMood);
router.put(
  '/profile',
  protect,
  upload.fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  updateProfile
);
router.post('/:id/follow', protect, toggleFollow);
router.get('/:identifier', optionalAuth, getUserProfile);

module.exports = router;
