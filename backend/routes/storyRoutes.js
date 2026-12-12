const express = require('express');
const {
  getStories,
  createStory,
  markStoryViewed,
  deleteStory,
} = require('../controllers/storyController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

const router = express.Router();

router.use(protect);
router.get('/', getStories);
router.post('/', upload.single('media'), createStory);
router.post('/:id/view', markStoryViewed);
router.delete('/:id', deleteStory);

module.exports = router;
