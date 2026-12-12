const mongoose = require('mongoose');
const Post = require('../models/Post');
const User = require('../models/User');
const { uploadMediaFile, deleteMediaAsset } = require('../config/cloudinary');
const { createAndEmitNotification } = require('./notificationHelper');
const { emitAll } = require('../config/socket');

const POST_POPULATE = [
  { path: 'author', select: 'fullName username avatar isVerified mood' },
  { path: 'comments.user', select: 'fullName username avatar isVerified' },
  {
    path: 'sharedFrom',
    populate: { path: 'author', select: 'fullName username avatar isVerified mood' },
  },
];

function extractHashtags(caption = '', explicitTags = []) {
  const fromCaption = (caption.match(/#[a-zA-Z0-9_]+/g) || []).map((t) =>
    t.slice(1).toLowerCase()
  );
  const parsedExplicit = Array.isArray(explicitTags)
    ? explicitTags
    : typeof explicitTags === 'string' && explicitTags.trim()
      ? explicitTags.split(',').map((t) => t.trim().replace(/^#/, '').toLowerCase())
      : [];

  return Array.from(new Set([...fromCaption, ...parsedExplicit].filter(Boolean)));
}

async function getFeedPosts(req, res, next) {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 30);
    const skip = (page - 1) * limit;
    const mode = req.query.mode || 'following';
    const search = (req.query.search || '').trim();
    const tag = (req.query.tag || '').trim().replace(/^#/, '').toLowerCase();

    const query = {};

    if (mode === 'following' && req.user) {
      const me = await User.findById(req.user._id).select('following');
      const followingIds = me?.following || [];
      // Show followed users + own posts; if user doesn't follow anyone yet, still show following-empty state cleanly unless mode=all
      query.author = { $in: [req.user._id, ...followingIds] };
    }

    if (search) {
      query.$or = [
        { caption: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
    }

    if (tag) {
      query.tags = tag;
    }

    const [posts, total] = await Promise.all([
      Post.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate(POST_POPULATE),
      Post.countDocuments(query),
    ]);

    return res.json({
      posts,
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + posts.length < total,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getTrendingTags(_req, res, next) {
  try {
    const tags = await Post.aggregate([
      { $unwind: '$tags' },
      { $group: { _id: '$tags', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
      { $project: { _id: 0, tag: '$_id', count: 1 } },
    ]);

    return res.json({ tags });
  } catch (err) {
    next(err);
  }
}

async function getUserPosts(req, res, next) {
  try {
    const { identifier } = req.params;
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 30);
    const skip = (page - 1) * limit;

    const userQuery = mongoose.Types.ObjectId.isValid(identifier)
      ? { _id: identifier }
      : { username: identifier.toLowerCase() };

    const targetUser = await User.findOne(userQuery).select('_id');
    if (!targetUser) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const [posts, total] = await Promise.all([
      Post.find({ author: targetUser._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate(POST_POPULATE),
      Post.countDocuments({ author: targetUser._id }),
    ]);

    return res.json({
      posts,
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + posts.length < total,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getPostById(req, res, next) {
  try {
    const post = await Post.findById(req.params.id).populate(POST_POPULATE);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }
    return res.json({ post });
  } catch (err) {
    next(err);
  }
}

async function createPost(req, res, next) {
  try {
    const { caption = '', tags, visibility = 'public', poll: rawPoll } = req.body;
    const files = req.files || [];

    let parsedPoll = null;
    if (rawPoll) {
      try {
        const candidate = typeof rawPoll === 'string' ? JSON.parse(rawPoll) : rawPoll;
        const cleanOptions = (candidate?.options || [])
          .map((opt) => (typeof opt === 'string' ? opt.trim() : opt?.text?.trim()))
          .filter(Boolean)
          .slice(0, 4);
        if (cleanOptions.length >= 2) {
          parsedPoll = {
            question: (candidate.question || '').trim(),
            options: cleanOptions.map((text) => ({ text, votes: [] })),
          };
        }
      } catch (_) {
        parsedPoll = null;
      }
    }

    if (!caption.trim() && files.length === 0 && !parsedPoll) {
      return res.status(400).json({ message: 'Please add text, media, or a poll.' });
    }

    const media = await Promise.all(
      files.map((file) => uploadMediaFile(file, 'socialconnect/posts'))
    );

    const extractedTags = extractHashtags(caption, tags);

    const post = await Post.create({
      author: req.user._id,
      caption: caption.trim(),
      media: media.filter(Boolean),
      tags: extractedTags,
      poll: parsedPoll,
      visibility: visibility === 'followers' ? 'followers' : 'public',
    });

    const populated = await Post.findById(post._id).populate(POST_POPULATE);
    return res.status(201).json({ post: populated });
  } catch (err) {
    next(err);
  }
}

async function updatePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only edit your own posts.' });
    }

    const { caption, tags, visibility, retainedMedia } = req.body;

    if (caption !== undefined) {
      post.caption = caption.trim();
      post.tags = extractHashtags(post.caption, tags);
    } else if (tags !== undefined) {
      post.tags = extractHashtags(post.caption, tags);
    }

    if (visibility && ['public', 'followers'].includes(visibility)) {
      post.visibility = visibility;
    }

    if (retainedMedia !== undefined) {
      let keepUrls = [];
      try {
        keepUrls = Array.isArray(retainedMedia) ? retainedMedia : JSON.parse(retainedMedia);
      } catch (_) {
        keepUrls = [];
      }
      const removed = post.media.filter((item) => !keepUrls.includes(item.url));
      await Promise.all(removed.map((item) => deleteMediaAsset(item.publicId, item.type)));
      post.media = post.media.filter((item) => keepUrls.includes(item.url));
    }

    if (req.files && req.files.length > 0) {
      const uploaded = await Promise.all(
        req.files.map((file) => uploadMediaFile(file, 'socialconnect/posts'))
      );
      post.media.push(...uploaded.filter(Boolean));
    }

    if (!post.caption && post.media.length === 0 && !post.sharedFrom) {
      return res.status(400).json({ message: 'Post cannot be empty.' });
    }

    await post.save();
    const populated = await Post.findById(post._id).populate(POST_POPULATE);
    return res.json({ post: populated });
  } catch (err) {
    next(err);
  }
}

async function deletePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only delete your own posts.' });
    }

    await Promise.all(
      (post.media || []).map((item) => deleteMediaAsset(item.publicId, item.type))
    );

    await User.updateMany(
      { savedPosts: post._id },
      { $pull: { savedPosts: post._id } }
    );

    await post.deleteOne();
    return res.json({ message: 'Post deleted successfully.', id: req.params.id });
  } catch (err) {
    next(err);
  }
}

async function toggleLike(req, res, next) {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    const userId = req.user._id.toString();
    const alreadyLiked = post.likes.some((id) => id.toString() === userId);

    if (alreadyLiked) {
      post.likes = post.likes.filter((id) => id.toString() !== userId);
    } else {
      post.likes.push(req.user._id);
    }

    await post.save();

    if (!alreadyLiked) {
      await createAndEmitNotification({
        recipient: post.author,
        sender: req.user._id,
        type: 'like',
        post: post._id,
        message: `${req.user.fullName} liked your post`,
      });
    }

    return res.json({
      liked: !alreadyLiked,
      likesCount: post.likes.length,
      likes: post.likes,
    });
  } catch (err) {
    next(err);
  }
}

async function addComment(req, res, next) {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: 'Comment text is required.' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    post.comments.push({
      user: req.user._id,
      text: text.trim(),
    });

    await post.save();
    const populated = await Post.findById(post._id).populate(POST_POPULATE);
    const createdComment = populated.comments[populated.comments.length - 1];

    await createAndEmitNotification({
      recipient: post.author,
      sender: req.user._id,
      type: 'comment',
      post: post._id,
      message: `${req.user.fullName} commented: "${text.trim().slice(0, 48)}"`,
    });

    return res.status(201).json({
      comment: createdComment,
      comments: populated.comments,
    });
  } catch (err) {
    next(err);
  }
}

async function deleteComment(req, res, next) {
  try {
    const { id, commentId } = req.params;
    const post = await Post.findById(id);

    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({ message: 'Comment not found.' });
    }

    const isCommentOwner = comment.user.toString() === req.user._id.toString();
    const isPostOwner = post.author.toString() === req.user._id.toString();

    if (!isCommentOwner && !isPostOwner) {
      return res.status(403).json({ message: 'You can only delete your own comments.' });
    }

    comment.deleteOne();
    await post.save();

    const populated = await Post.findById(post._id).populate(POST_POPULATE);
    return res.json({
      message: 'Comment deleted.',
      comments: populated.comments,
    });
  } catch (err) {
    next(err);
  }
}

async function sharePost(req, res, next) {
  try {
    const original = await Post.findById(req.params.id);
    if (!original) {
      return res.status(404).json({ message: 'Original post not found.' });
    }

    const rootPostId = original.sharedFrom || original._id;
    const rootPost = await Post.findById(rootPostId);
    if (!rootPost) {
      return res.status(404).json({ message: 'Original post no longer exists.' });
    }

    const { caption = '' } = req.body;
    rootPost.shareCount = (rootPost.shareCount || 0) + 1;
    await rootPost.save();

    const shared = await Post.create({
      author: req.user._id,
      caption: caption.trim(),
      sharedFrom: rootPost._id,
      tags: extractHashtags(caption),
    });

    await createAndEmitNotification({
      recipient: rootPost.author,
      sender: req.user._id,
      type: 'share',
      post: shared._id,
      message: `${req.user.fullName} shared your post`,
    });

    const populated = await Post.findById(shared._id).populate(POST_POPULATE);
    return res.status(201).json({
      post: populated,
      shareCount: rootPost.shareCount,
    });
  } catch (err) {
    next(err);
  }
}

async function toggleSavePost(req, res, next) {
  try {
    const post = await Post.findById(req.params.id).select('_id');
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    const user = await User.findById(req.user._id);
    const alreadySaved = user.savedPosts.some(
      (id) => id.toString() === req.params.id
    );

    if (alreadySaved) {
      user.savedPosts = user.savedPosts.filter(
        (id) => id.toString() !== req.params.id
      );
    } else {
      user.savedPosts.push(post._id);
    }

    await user.save();
    return res.json({
      saved: !alreadySaved,
      savedPosts: user.savedPosts,
    });
  } catch (err) {
    next(err);
  }
}

async function toggleReaction(req, res, next) {
  try {
    const { emoji } = req.body;
    const allowed = ['❤️', '🔥', '😂', '🤯', '👏'];
    if (!allowed.includes(emoji)) {
      return res.status(400).json({ message: 'Invalid reaction emoji.' });
    }

    const post = await Post.findById(req.params.id);
    if (!post) {
      return res.status(404).json({ message: 'Post not found.' });
    }

    const userId = req.user._id.toString();
    const existingIdx = (post.reactions || []).findIndex(
      (r) => r.user.toString() === userId
    );

    let activeEmoji = emoji;
    if (existingIdx !== -1) {
      if (post.reactions[existingIdx].emoji === emoji) {
        post.reactions.splice(existingIdx, 1);
        activeEmoji = null;
      } else {
        post.reactions[existingIdx].emoji = emoji;
      }
    } else {
      post.reactions.push({ user: req.user._id, emoji });
    }

    await post.save();

    if (activeEmoji) {
      await createAndEmitNotification({
        recipient: post.author,
        sender: req.user._id,
        type: 'like',
        post: post._id,
        message: `${req.user.fullName} reacted ${activeEmoji} to your post`,
      });
    }

    return res.json({ reactions: post.reactions, activeEmoji });
  } catch (err) {
    next(err);
  }
}

async function votePoll(req, res, next) {
  try {
    const { optionId } = req.body;
    const post = await Post.findById(req.params.id);
    if (!post || !post.poll || !post.poll.options?.length) {
      return res.status(404).json({ message: 'Poll not found on this post.' });
    }

    const userId = req.user._id.toString();
    const targetOption = post.poll.options.id(optionId);
    if (!targetOption) {
      return res.status(404).json({ message: 'Poll option not found.' });
    }

    // Remove previous vote from any option so user has one clean vote
    post.poll.options.forEach((opt) => {
      opt.votes = opt.votes.filter((id) => id.toString() !== userId);
    });
    targetOption.votes.push(req.user._id);

    await post.save();
    emitAll('post:pollUpdated', { postId: post._id.toString(), poll: post.poll });

    return res.json({ poll: post.poll });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getFeedPosts,
  getTrendingTags,
  getUserPosts,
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
};
