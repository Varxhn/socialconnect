const mongoose = require('mongoose');
const User = require('../models/User');
const Post = require('../models/Post');
const { uploadMediaFile, deleteMediaAsset } = require('../config/cloudinary');
const { createAndEmitNotification } = require('./notificationHelper');

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function getUserProfile(req, res, next) {
  try {
    const identifier = (req.params.identifier || '').trim();
    if (!identifier) {
      return res.status(400).json({ message: 'User identifier is required.' });
    }
    const query = mongoose.Types.ObjectId.isValid(identifier)
      ? { _id: identifier }
      : { username: identifier.toLowerCase() };

    const user = await User.findOne(query)
      .select('-password')
      .populate('followers', 'fullName username avatar bio isVerified')
      .populate('following', 'fullName username avatar bio isVerified');

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const postsCount = await Post.countDocuments({ author: user._id });
    const isFollowing = req.user
      ? user.followers.some((f) => f._id.toString() === req.user._id.toString())
      : false;

    return res.json({
      user,
      postsCount,
      isFollowing,
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const {
      fullName,
      username,
      bio,
      location,
      website,
      removeAvatar,
      removeCoverImage,
    } = req.body || {};
    const shouldRemoveAvatar = removeAvatar === true || removeAvatar === 'true';
    const shouldRemoveCover = removeCoverImage === true || removeCoverImage === 'true';

    if (fullName !== undefined) {
      if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 60) {
        return res.status(400).json({ message: 'Full name must be between 2 and 60 characters.' });
      }
      user.fullName = fullName.trim();
    }
    if (username !== undefined) {
      if (typeof username !== 'string') {
        return res.status(400).json({ message: 'Invalid username.' });
      }
      const normalized = username.trim().toLowerCase();
      if (!/^[a-z0-9._]{3,30}$/.test(normalized)) {
        return res.status(400).json({
          message: 'Username must be 3-30 characters and contain only letters, numbers, dots, or underscores.',
        });
      }
      if (normalized !== user.username) {
        const taken = await User.findOne({ username: normalized, _id: { $ne: user._id } });
        if (taken) {
          return res.status(409).json({ message: 'Username is already taken.' });
        }
        user.username = normalized;
      }
    }
    if (bio !== undefined) {
      if (typeof bio !== 'string') return res.status(400).json({ message: 'Invalid bio.' });
      user.bio = bio.trim();
    }
    if (location !== undefined) {
      if (typeof location !== 'string') return res.status(400).json({ message: 'Invalid location.' });
      user.location = location.trim();
    }
    if (website !== undefined) {
      if (typeof website !== 'string') return res.status(400).json({ message: 'Invalid website.' });
      const trimmedSite = website.trim();
      if (trimmedSite && !/^https?:\/\/\S+$/i.test(trimmedSite)) {
        return res.status(400).json({ message: 'Website must start with http:// or https://.' });
      }
      user.website = trimmedSite;
    }

    if (req.files?.avatar?.[0]) {
      if (user.avatar) {
        await deleteMediaAsset(user.avatar, 'image');
      }
      const uploaded = await uploadMediaFile(req.files.avatar[0], 'socialconnect/avatars');
      user.avatar = uploaded.url;
    } else if (shouldRemoveAvatar) {
      if (user.avatar) {
        await deleteMediaAsset(user.avatar, 'image');
      }
      user.avatar = '';
    }

    if (req.files?.coverImage?.[0]) {
      if (user.coverImage) {
        await deleteMediaAsset(user.coverImage, 'image');
      }
      const uploaded = await uploadMediaFile(req.files.coverImage[0], 'socialconnect/covers');
      user.coverImage = uploaded.url;
    } else if (shouldRemoveCover) {
      if (user.coverImage) {
        await deleteMediaAsset(user.coverImage, 'image');
      }
      user.coverImage = '';
    }

    await user.save();

    const updated = await User.findById(user._id)
      .select('-password')
      .populate('followers', 'fullName username avatar isVerified')
      .populate('following', 'fullName username avatar isVerified');

    return res.json({ user: updated });
  } catch (err) {
    next(err);
  }
}

async function toggleFollow(req, res, next) {
  try {
    const targetId = req.params.id;
    const currentUserId = req.user._id;

    if (targetId === currentUserId.toString()) {
      return res.status(400).json({ message: 'You cannot follow yourself.' });
    }

    const [targetUser, currentUser] = await Promise.all([
      User.findById(targetId),
      User.findById(currentUserId),
    ]);

    if (!targetUser || !currentUser) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const alreadyFollowing = currentUser.following.some(
      (id) => id.toString() === targetId
    );

    if (alreadyFollowing) {
      currentUser.following = currentUser.following.filter(
        (id) => id.toString() !== targetId
      );
      targetUser.followers = targetUser.followers.filter(
        (id) => id.toString() !== currentUserId.toString()
      );
    } else {
      currentUser.following.push(targetUser._id);
      targetUser.followers.push(currentUser._id);
    }

    await Promise.all([currentUser.save(), targetUser.save()]);

    if (!alreadyFollowing) {
      await createAndEmitNotification({
        recipient: targetUser._id,
        sender: currentUser._id,
        type: 'follow',
        message: `${currentUser.fullName} started following you`,
      });
    }

    return res.json({
      isFollowing: !alreadyFollowing,
      followersCount: targetUser.followers.length,
      followingCount: currentUser.following.length,
    });
  } catch (err) {
    next(err);
  }
}

async function searchUsers(req, res, next) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 40);
    const safeRegex = escapeRegex(q);

    const filter = safeRegex
      ? {
          $or: [
            { fullName: { $regex: safeRegex, $options: 'i' } },
            { username: { $regex: safeRegex, $options: 'i' } },
            { bio: { $regex: safeRegex, $options: 'i' } },
          ],
        }
      : {};

    const users = await User.find(filter)
      .select('fullName username avatar bio followers following isVerified')
      .sort({ createdAt: -1 })
      .limit(limit);

    return res.json({ users });
  } catch (err) {
    next(err);
  }
}

async function getSuggestedUsers(req, res, next) {
  try {
    const currentUser = await User.findById(req.user._id).select('following');
    const excludedIds = [req.user._id, ...(currentUser?.following || [])];

    const users = await User.find({ _id: { $nin: excludedIds } })
      .select('fullName username avatar bio followers isVerified')
      .sort({ createdAt: -1 })
      .limit(6);

    return res.json({ users });
  } catch (err) {
    next(err);
  }
}

async function getSavedPosts(req, res, next) {
  try {
    const user = await User.findById(req.user._id).populate({
      path: 'savedPosts',
      options: { sort: { createdAt: -1 } },
      populate: [
        { path: 'author', select: 'fullName username avatar isVerified mood' },
        { path: 'comments.user', select: 'fullName username avatar isVerified' },
        {
          path: 'sharedFrom',
          populate: { path: 'author', select: 'fullName username avatar isVerified mood' },
        },
      ],
    });

    return res.json({ posts: user?.savedPosts || [] });
  } catch (err) {
    next(err);
  }
}

async function updateMood(req, res, next) {
  try {
    const { emoji = '', text = '' } = req.body || {};
    if (typeof emoji !== 'string' || typeof text !== 'string') {
      return res.status(400).json({ message: 'Invalid mood format.' });
    }
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { mood: { emoji: emoji.trim().slice(0, 8), text: text.trim().slice(0, 40) } },
      { new: true }
    ).select('-password');
    return res.json({ user, mood: user.mood });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getUserProfile,
  updateProfile,
  updateMood,
  toggleFollow,
  searchUsers,
  getSuggestedUsers,
  getSavedPosts,
};
