const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Post = require('../models/Post');
const Story = require('../models/Story');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Notification = require('../models/Notification');

function ensureSeedAssets() {
  if (process.env.VERCEL === '1') return;
  const assetsDir = path.join(__dirname, '..', 'seed-assets');
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }

  const svgs = {
    'cover-aurora.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400"><defs><linearGradient id="g1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1e1b4b"/><stop offset="45%" stop-color="#6d28d9"/><stop offset="100%" stop-color="#ec4899"/></linearGradient></defs><rect width="1200" height="400" fill="url(#g1)"/><circle cx="240" cy="120" r="180" fill="#38bdf8" opacity="0.22"/><circle cx="960" cy="300" r="220" fill="#f472b6" opacity="0.22"/></svg>`,
    'cover-ocean.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 400"><defs><linearGradient id="g2" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0f172a"/><stop offset="50%" stop-color="#0284c7"/><stop offset="100%" stop-color="#2dd4bf"/></linearGradient></defs><rect width="1200" height="400" fill="url(#g2)"/><circle cx="880" cy="110" r="170" fill="#a7f3d0" opacity="0.2"/><circle cx="300" cy="320" r="210" fill="#38bdf8" opacity="0.18"/></svg>`,
    'post-studio.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 720"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#312e81"/></linearGradient><linearGradient id="card" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#ec4899"/></linearGradient></defs><rect width="1000" height="720" fill="url(#bg)"/><circle cx="760" cy="180" r="190" fill="#38bdf8" opacity="0.16"/><rect x="130" y="130" width="740" height="460" rx="28" fill="#111827" stroke="#334155" stroke-width="2"/><rect x="180" y="185" width="320" height="220" rx="18" fill="url(#card)" opacity="0.9"/><rect x="540" y="195" width="270" height="24" rx="12" fill="#e2e8f0" opacity="0.85"/><rect x="540" y="242" width="210" height="16" rx="8" fill="#94a3b8" opacity="0.65"/><rect x="540" y="278" width="240" height="16" rx="8" fill="#94a3b8" opacity="0.45"/><rect x="180" y="445" width="630" height="90" rx="16" fill="#1e293b"/><text x="210" y="500" fill="#f8fafc" font-family="system-ui,sans-serif" font-size="28" font-weight="700">Design System v2.4 — Dark-first tokens &amp; motion</text></svg>`,
    'post-sunset.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 720"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e1b4b"/><stop offset="55%" stop-color="#be185d"/><stop offset="100%" stop-color="#fb923c"/></linearGradient></defs><rect width="1000" height="720" fill="url(#sky)"/><circle cx="500" cy="360" r="120" fill="#fde047" opacity="0.85"/><path d="M0 520 Q250 430 500 500 T1000 480 L1000 720 L0 720 Z" fill="#0f172a" opacity="0.88"/><path d="M0 590 Q320 520 640 580 T1000 560 L1000 720 L0 720 Z" fill="#020617"/></svg>`,
    'post-code.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 640"><rect width="1000" height="640" fill="#090d16"/><rect x="90" y="80" width="820" height="480" rx="22" fill="#111827" stroke="#1f2937" stroke-width="2"/><circle cx="140" cy="124" r="9" fill="#ef4444"/><circle cx="170" cy="124" r="9" fill="#f59e0b"/><circle cx="200" cy="124" r="9" fill="#10b981"/><text x="140" y="210" fill="#a78bfa" font-family="monospace" font-size="26">socket.on('message:new', (payload) =&gt; {</text><text x="180" y="262" fill="#38bdf8" font-family="monospace" font-size="24">appendRealtimeMessage(payload);</text><text x="180" y="314" fill="#34d399" font-family="monospace" font-size="24">triggerHapticToast('New message');</text><text x="140" y="366" fill="#a78bfa" font-family="monospace" font-size="26">});</text><rect x="140" y="425" width="720" height="74" rx="14" fill="#1e293b"/><text x="172" y="472" fill="#f1f5f9" font-family="system-ui,sans-serif" font-size="24">Sub-50ms Socket.IO delivery across active conversations</text></svg>`,
  };

  for (const [filename, content] of Object.entries(svgs)) {
    const filePath = path.join(assetsDir, filename);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, content, 'utf8');
    }
  }
}

async function seedIfEmpty() {
  ensureSeedAssets();
  const userCount = await User.countDocuments();
  if (userCount > 0) return;

  const users = await User.create([
    {
      fullName: 'Maya Lin',
      username: 'mayalin',
      email: 'maya@socialconnect.dev',
      password: 'password123',
      bio: 'Product Designer & Creative Technologist. Crafting dark-mode interfaces, micro-interactions, and visual stories.',
      location: 'San Francisco, CA',
      website: 'https://mayalin.design',
      coverImage: '/seed-assets/cover-aurora.svg',
      mood: { emoji: '🎨', text: 'Designing' },
      isVerified: true,
    },
    {
      fullName: 'Arjun Patel',
      username: 'arjun.codes',
      email: 'arjun@socialconnect.dev',
      password: 'password123',
      bio: 'Full-stack engineer building real-time systems with Node.js, React, MongoDB & Socket.IO.',
      location: 'Bengaluru, IN',
      website: 'https://github.com/arjun-codes',
      coverImage: '/seed-assets/cover-ocean.svg',
      mood: { emoji: '⚡', text: 'Shipping' },
      isVerified: true,
    },
    {
      fullName: 'Elena Rostova',
      username: 'elena_lens',
      email: 'elena@socialconnect.dev',
      password: 'password123',
      bio: 'Golden hour chaser, street photographer, and visual storyteller. Always exploring new cities.',
      location: 'Amsterdam, NL',
      coverImage: '/seed-assets/cover-aurora.svg',
      mood: { emoji: '📸', text: 'Golden Hour' },
      isVerified: false,
    },
    {
      fullName: 'Liam Brooks',
      username: 'liambrooks',
      email: 'liam@socialconnect.dev',
      password: 'password123',
      bio: 'Indie founder & coffee enthusiast sharing build-in-public updates and product notes.',
      location: 'Austin, TX',
      coverImage: '/seed-assets/cover-ocean.svg',
      mood: { emoji: '☕', text: 'Building' },
      isVerified: false,
    },
  ]);

  const [maya, arjun, elena, liam] = users;

  // Mutual follows
  maya.following = [arjun._id, elena._id];
  maya.followers = [arjun._id, elena._id, liam._id];
  arjun.following = [maya._id, elena._id, liam._id];
  arjun.followers = [maya._id, liam._id];
  elena.following = [maya._id];
  elena.followers = [maya._id, arjun._id];
  liam.following = [maya._id, arjun._id];
  liam.followers = [arjun._id];

  await Promise.all(users.map((u) => u.save({ validateBeforeSave: false })));

  const post1 = await Post.create({
    author: maya._id,
    caption:
      'Just wrapped up the new SocialConnect visual language — deep slate surfaces, crisp typography, and smooth theme transitions. What do you think of dark-first social feeds? #design #uiux #socialconnect',
    media: [{ url: '/seed-assets/post-studio.svg', type: 'image' }],
    tags: ['design', 'uiux', 'socialconnect'],
    likes: [arjun._id, elena._id, liam._id],
    comments: [
      {
        user: arjun._id,
        text: 'The contrast hierarchy and card spacing look super sharp!',
      },
      {
        user: elena._id,
        text: 'Love the dark mode palette — photos really pop against it.',
      },
    ],
  });

  const post2 = await Post.create({
    author: elena._id,
    caption:
      'Caught this sunset gradient over the ridge after a long hike. Sometimes stepping away from the screen resets everything. #photography #sunset #travel',
    media: [{ url: '/seed-assets/post-sunset.svg', type: 'image' }],
    tags: ['photography', 'sunset', 'travel'],
    likes: [maya._id, arjun._id],
    comments: [
      {
        user: maya._id,
        text: 'Those warm amber and violet tones are unreal.',
      },
    ],
  });

  const post3 = await Post.create({
    author: arjun._id,
    caption:
      'Shipped real-time direct messaging, live polls, and instant notifications powered by Socket.IO + MongoDB. Vote below on what we should build next! #javascript #nodejs #realtime',
    media: [{ url: '/seed-assets/post-code.svg', type: 'image' }],
    tags: ['javascript', 'nodejs', 'realtime'],
    likes: [maya._id, liam._id],
    reactions: [
      { user: maya._id, emoji: '🔥' },
      { user: liam._id, emoji: '🤯' },
    ],
    poll: {
      question: 'Which SocialConnect feature should ship next?',
      options: [
        { text: 'Live Audio Spaces', votes: [maya._id] },
        { text: 'Custom Profile Themes', votes: [liam._id] },
        { text: 'Collaborative Photo Albums', votes: [] },
      ],
    },
    comments: [
      {
        user: liam._id,
        text: 'Sub-50ms delivery feels so snappy in chat!',
      },
    ],
  });

  await Story.create([
    {
      author: maya._id,
      text: 'Sketching the new 24h Stories viewer in dark mode ✨',
      mediaUrl: '/seed-assets/post-studio.svg',
      mediaType: 'image',
      bgGradient: 'linear-gradient(135deg, #7c5cff 0%, #ec4899 100%)',
    },
    {
      author: elena._id,
      text: 'Evening light over the canal — no filter needed.',
      mediaUrl: '/seed-assets/post-sunset.svg',
      mediaType: 'image',
      bgGradient: 'linear-gradient(135deg, #be185d 0%, #fb923c 100%)',
    },
    {
      author: arjun._id,
      text: 'Live Polls + Ctrl+K Quick Jump are now live on SocialConnect ⚡',
      mediaType: 'text',
      bgGradient: 'linear-gradient(135deg, #0f172a 0%, #0284c7 50%, #7c5cff 100%)',
    },
  ]);

  await Post.create({
    author: liam._id,
    caption:
      'Morning espresso + reviewing our weekly community metrics. Excited to see creators connecting here every day! #buildinpublic #community',
    tags: ['buildinpublic', 'community'],
    likes: [arjun._id],
  });

  // Seed one conversation between Maya and Arjun
  const convo = await Conversation.create({
    participants: [maya._id, arjun._id],
    unreadCounts: {
      [maya._id.toString()]: 1,
      [arjun._id.toString()]: 0,
    },
  });

  const msg1 = await Message.create({
    conversationId: convo._id,
    sender: maya._id,
    recipient: arjun._id,
    text: 'Hey Arjun! Just pushed the updated profile cover layouts.',
    readBy: [maya._id, arjun._id],
  });

  const msg2 = await Message.create({
    conversationId: convo._id,
    sender: arjun._id,
    recipient: maya._id,
    text: 'Awesome! The real-time feed and chat sockets are wired up and ready to test.',
    readBy: [arjun._id],
  });

  convo.lastMessage = msg2._id;
  await convo.save();

  await Notification.create([
    {
      recipient: maya._id,
      sender: arjun._id,
      type: 'comment',
      post: post1._id,
      message: 'Arjun Patel commented on your post',
    },
    {
      recipient: maya._id,
      sender: elena._id,
      type: 'like',
      post: post1._id,
      message: 'Elena Rostova liked your post',
    },
    {
      recipient: maya._id,
      sender: liam._id,
      type: 'follow',
      message: 'Liam Brooks started following you',
    },
  ]);

  console.log('Seeded initial SocialConnect demo accounts and posts.');
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const { connectDB, disconnectDB } = require('./db');
  connectDB()
    .then(() => seedIfEmpty())
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { seedIfEmpty, ensureSeedAssets };
