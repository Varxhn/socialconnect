const path = require('path');
const Story = require('../models/Story');
const User = require('../models/User');
const { uploadMediaFile, deleteMediaAsset } = require('../config/cloudinary');

async function getStories(req, res, next) {
  try {
    const now = new Date();
    const me = req.user ? await User.findById(req.user._id).select('following') : null;
    const authorIds = me ? [req.user._id, ...(me.following || [])] : null;

    // Fetch active stories from followed users + own, or all active stories if few
    let stories = await Story.find({
      expiresAt: { $gt: now },
      ...(authorIds ? { author: { $in: authorIds } } : {}),
    })
      .populate('author', 'fullName username avatar isVerified mood')
      .sort({ createdAt: 1 });

    if (stories.length === 0) {
      stories = await Story.find({ expiresAt: { $gt: now } })
        .populate('author', 'fullName username avatar isVerified mood')
        .sort({ createdAt: 1 })
        .limit(20);
    }

    // Group stories by author
    const groupedMap = new Map();
    for (const story of stories) {
      if (!story.author) continue;
      const authorId = story.author._id.toString();
      if (!groupedMap.has(authorId)) {
        groupedMap.set(authorId, {
          author: story.author,
          items: [],
          hasUnviewed: false,
        });
      }
      const group = groupedMap.get(authorId);
      const viewed = req.user
        ? story.viewers.some((id) => id.toString() === req.user._id.toString())
        : false;
      if (!viewed) group.hasUnviewed = true;
      group.items.push({
        ...story.toObject(),
        viewed,
      });
    }

    const groups = Array.from(groupedMap.values());
    // Put current user's story group first if present
    if (req.user) {
      groups.sort((a, b) => {
        if (a.author._id.toString() === req.user._id.toString()) return -1;
        if (b.author._id.toString() === req.user._id.toString()) return 1;
        return Number(b.hasUnviewed) - Number(a.hasUnviewed);
      });
    }

    return res.json({ groups });
  } catch (err) {
    next(err);
  }
}

async function createStory(req, res, next) {
  try {
    const { text = '', bgGradient } = req.body || {};
    if (typeof text !== 'string') {
      return res.status(400).json({ message: 'Invalid story text.' });
    }
    const file = req.file;

    if (!text.trim() && !file) {
      return res.status(400).json({ message: 'Please add text or a photo/video for your story.' });
    }

    let mediaUrl = '';
    let mediaType = 'text';
    if (file) {
      const uploaded = await uploadMediaFile(file, 'socialconnect/stories');
      mediaUrl = uploaded.url;
      mediaType = uploaded.type;
    }

    const story = await Story.create({
      author: req.user._id,
      text: text.trim(),
      mediaUrl,
      mediaType,
      bgGradient: bgGradient || 'linear-gradient(135deg, #7c5cff 0%, #ec4899 100%)',
    });

    const populated = await Story.findById(story._id).populate(
      'author',
      'fullName username avatar isVerified mood'
    );

    return res.status(200).json({ story: populated });
  } catch (err) {
    next(err);
  }
}

async function markStoryViewed(req, res, next) {
  try {
    const story = await Story.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { viewers: req.user._id } },
      { new: true }
    );
    if (!story) {
      return res.status(404).json({ message: 'Story not found.' });
    }
    return res.json({ viewersCount: story.viewers.length });
  } catch (err) {
    next(err);
  }
}

async function deleteStory(req, res, next) {
  try {
    const story = await Story.findById(req.params.id);
    if (!story) {
      return res.status(404).json({ message: 'Story not found.' });
    }
    if (story.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only delete your own story.' });
    }
    if (story.mediaUrl && !story.mediaUrl.startsWith('/seed-assets/')) {
      const assetId = story.mediaUrl.startsWith('/uploads/')
        ? path.basename(story.mediaUrl)
        : story.mediaUrl;
      await deleteMediaAsset(assetId, story.mediaType);
    }
    await story.deleteOne();
    return res.json({ message: 'Story deleted.', id: req.params.id });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getStories,
  createStory,
  markStoryViewed,
  deleteStory,
};
