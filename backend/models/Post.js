const mongoose = require('mongoose');

const mediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    type: { type: String, enum: ['image', 'video'], default: 'image' },
    publicId: { type: String, default: '' },
  },
  { _id: false }
);

const commentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    text: {
      type: String,
      required: [true, 'Comment text is required'],
      trim: true,
      maxlength: [600, 'Comment cannot exceed 600 characters'],
    },
  },
  {
    timestamps: true,
  }
);

const reactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    emoji: {
      type: String,
      enum: ['❤️', '🔥', '😂', '🤯', '👏'],
      required: true,
    },
  },
  { _id: false }
);

const pollOptionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, maxlength: 80 },
  votes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
});

const pollSchema = new mongoose.Schema(
  {
    question: { type: String, trim: true, maxlength: 160, default: '' },
    options: { type: [pollOptionSchema], default: [] },
  },
  { _id: false }
);

const postSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    caption: {
      type: String,
      default: '',
      trim: true,
      maxlength: [2200, 'Post content cannot exceed 2200 characters'],
    },
    media: {
      type: [mediaSchema],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
      index: true,
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    reactions: {
      type: [reactionSchema],
      default: [],
    },
    poll: {
      type: pollSchema,
      default: null,
    },
    comments: {
      type: [commentSchema],
      default: [],
    },
    sharedFrom: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Post',
      default: null,
    },
    shareCount: {
      type: Number,
      default: 0,
    },
    visibility: {
      type: String,
      enum: ['public', 'followers'],
      default: 'public',
    },
  },
  {
    timestamps: true,
  }
);

postSchema.index({ caption: 'text', tags: 'text' });
postSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Post', postSchema);
