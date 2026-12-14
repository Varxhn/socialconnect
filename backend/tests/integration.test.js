const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

process.env.NODE_ENV = 'test';
process.env.USE_IN_MEMORY_DB = 'true';
process.env.JWT_SECRET = 'test_jwt_secret';

const { server } = require('../server');
const { connectDB, disconnectDB } = require('../config/db');

let baseUrl = '';
let mayaToken = '';
let arjunToken = '';
let mayaId = '';
let arjunId = '';
let createdPostId = '';
let conversationId = '';

test.before(async () => {
  await connectDB();
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await disconnectDB();
});

async function apiReq(endpoint, { method = 'GET', token = '', body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Health check and registered user signup/login (no demo accounts)', async () => {
  const health = await apiReq('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.status, 'ok');

  // Verify no demo accounts are pre-seeded
  const demoAttempt = await apiReq('/auth/login', {
    method: 'POST',
    body: { identifier: 'maya@socialconnect.dev', password: 'password123' },
  });
  assert.equal(demoAttempt.status, 401);

  const reg1 = await apiReq('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Alice Carter',
      username: 'alice.carter',
      email: 'alice@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    },
  });
  assert.equal(reg1.status, 200);
  mayaToken = reg1.data.token;
  mayaId = reg1.data.user._id;

  const reg2 = await apiReq('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Bob Singh',
      username: 'bob.singh',
      email: 'bob@example.com',
      password: 'password123',
      confirmPassword: 'password123',
    },
  });
  assert.equal(reg2.status, 200);

  const bobLogin = await apiReq('/auth/login', {
    method: 'POST',
    body: { identifier: 'bob.singh', password: 'password123' },
  });
  assert.equal(bobLogin.status, 200);
  arjunToken = bobLogin.data.token;
  arjunId = bobLogin.data.user._id;
});

test('Registration, duplicate guard, and forgot/reset password flow', async () => {
  const reg = await apiReq('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Test User',
      username: 'test.user',
      email: 'test@socialconnect.dev',
      password: 'password123',
      confirmPassword: 'password123',
    },
  });
  assert.equal(reg.status, 200);
  assert.equal(reg.data.user.username, 'test.user');
  assert.equal(reg.data.user.password, undefined);

  const dup = await apiReq('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Test User',
      username: 'test.user',
      email: 'test@socialconnect.dev',
      password: 'password123',
    },
  });
  assert.equal(dup.status, 409);

  const forgot = await apiReq('/auth/forgot-password', {
    method: 'POST',
    body: { email: 'test@socialconnect.dev' },
  });
  assert.equal(forgot.status, 200);
  assert.ok(forgot.data.resetToken);

  const reset = await apiReq('/auth/reset-password', {
    method: 'POST',
    body: {
      token: forgot.data.resetToken,
      password: 'newpassword456',
      confirmPassword: 'newpassword456',
    },
  });
  assert.equal(reset.status, 200);

  const loginNew = await apiReq('/auth/login', {
    method: 'POST',
    body: { identifier: 'test@socialconnect.dev', password: 'newpassword456' },
  });
  assert.equal(loginNew.status, 200);
});

test('Post CRUD, likes, comments, share, and bookmark persistence', async () => {
  const create = await apiReq('/posts', {
    method: 'POST',
    token: mayaToken,
    body: { caption: 'Testing #socialconnect integration!', visibility: 'public' },
  });
  assert.equal(create.status, 200);
  createdPostId = create.data.post._id;
  assert.ok(create.data.post.tags.includes('socialconnect'));

  const edit = await apiReq(`/posts/${createdPostId}`, {
    method: 'PUT',
    token: mayaToken,
    body: { caption: 'Edited #socialconnect post' },
  });
  assert.equal(edit.status, 200);
  assert.equal(edit.data.post.caption, 'Edited #socialconnect post');

  const like = await apiReq(`/posts/${createdPostId}/like`, {
    method: 'POST',
    token: arjunToken,
  });
  assert.equal(like.status, 200);
  assert.equal(like.data.liked, true);
  assert.equal(like.data.likesCount, 1);

  const comment = await apiReq(`/posts/${createdPostId}/comments`, {
    method: 'POST',
    token: arjunToken,
    body: { text: 'Great post!' },
  });
  assert.equal(comment.status, 200);
  assert.equal(comment.data.comments.length, 1);
  const commentId = comment.data.comment._id;

  const delComment = await apiReq(`/posts/${createdPostId}/comments/${commentId}`, {
    method: 'DELETE',
    token: arjunToken,
  });
  assert.equal(delComment.status, 200);
  assert.equal(delComment.data.comments.length, 0);

  const share = await apiReq(`/posts/${createdPostId}/share`, {
    method: 'POST',
    token: arjunToken,
    body: { caption: 'Sharing this!' },
  });
  assert.equal(share.status, 200);
  assert.equal(share.data.shareCount, 1);

  const myShared = await apiReq('/posts/shared', {
    token: arjunToken,
  });
  assert.equal(myShared.status, 200);
  assert.equal(myShared.data.posts.length, 1);
  assert.equal(myShared.data.posts[0].caption, 'Sharing this!');
  assert.equal(myShared.data.posts[0].sharedFrom._id, createdPostId);

  const userShared = await apiReq('/posts/user/bob.singh?type=shared', {
    token: mayaToken,
  });
  assert.equal(userShared.status, 200);
  assert.equal(userShared.data.posts.length, 1);

  const save = await apiReq(`/posts/${createdPostId}/save`, {
    method: 'POST',
    token: arjunToken,
  });
  assert.equal(save.status, 200);
  assert.equal(save.data.saved, true);

  const delPost = await apiReq(`/posts/${createdPostId}`, {
    method: 'DELETE',
    token: mayaToken,
  });
  assert.equal(delPost.status, 200);
});

test('User profile, follow/unfollow, messaging, and notifications', async () => {
  const profile = await apiReq('/users/bob.singh', { token: mayaToken });
  assert.equal(profile.status, 200);
  assert.equal(profile.data.user.username, 'bob.singh');

  const clearedProfile = await apiReq('/users/profile', {
    method: 'PUT',
    token: mayaToken,
    body: { removeAvatar: true, removeCoverImage: true },
  });
  assert.equal(clearedProfile.status, 200);
  assert.equal(clearedProfile.data.user.avatar, '');
  assert.equal(clearedProfile.data.user.coverImage, '');

  const follow = await apiReq(`/users/${arjunId}/follow`, {
    method: 'POST',
    token: mayaToken,
  });
  assert.equal(follow.status, 200);
  assert.equal(follow.data.isFollowing, true);

  const unfollow = await apiReq(`/users/${arjunId}/follow`, {
    method: 'POST',
    token: mayaToken,
  });
  assert.equal(unfollow.status, 200);
  assert.equal(unfollow.data.isFollowing, false);

  const followBack = await apiReq(`/users/${arjunId}/follow`, {
    method: 'POST',
    token: mayaToken,
  });
  assert.equal(followBack.status, 200);
  assert.equal(followBack.data.isFollowing, true);

  const createdConvo = await apiReq('/messages/conversations', {
    method: 'POST',
    token: mayaToken,
    body: { recipientId: arjunId },
  });
  assert.equal(createdConvo.status, 200);

  const convos = await apiReq('/messages/conversations', { token: mayaToken });
  assert.equal(convos.status, 200);
  assert.ok(convos.data.conversations.length >= 1);
  conversationId = convos.data.conversations[0]._id;

  const sent = await apiReq('/messages', {
    method: 'POST',
    token: mayaToken,
    body: { conversationId, text: 'Integration test message' },
  });
  assert.equal(sent.status, 200);
  assert.equal(sent.data.message.text, 'Integration test message');

  const msgs = await apiReq(`/messages/${conversationId}`, { token: arjunToken });
  assert.equal(msgs.status, 200);
  assert.ok(msgs.data.messages.some((m) => m.text === 'Integration test message'));

  const reactMsg = await apiReq(`/messages/${sent.data.message._id}/react`, {
    method: 'POST',
    token: arjunToken,
    body: { emoji: '❤️' },
  });
  assert.equal(reactMsg.status, 200);
  assert.equal(reactMsg.data.reactions.length, 1);
  assert.equal(reactMsg.data.reactions[0].emoji, '❤️');

  const notifs = await apiReq('/notifications', { token: arjunToken });
  assert.equal(notifs.status, 200);
  assert.ok(notifs.data.notifications.length >= 1);
  // DM notifications live on Messages badges, not inside the social Notifications feed
  assert.equal(notifs.data.notifications.some((n) => n.type === 'message'), false);

  const readAll = await apiReq('/notifications/read-all', {
    method: 'PATCH',
    token: arjunToken,
  });
  assert.equal(readAll.status, 200);
});

test('24h Stories, Interactive Polls, Emoji Reactions, and Live Mood status', async () => {
  const createStory = await apiReq('/stories', {
    method: 'POST',
    token: mayaToken,
    body: { text: 'Testing 24h story creation!' },
  });
  assert.equal(createStory.status, 200);
  const storyId = createStory.data.story._id;

  const storiesRes = await apiReq('/stories', { token: mayaToken });
  assert.equal(storiesRes.status, 200);
  assert.ok(storiesRes.data.groups.length >= 1);

  const viewStory = await apiReq(`/stories/${storyId}/view`, {
    method: 'POST',
    token: arjunToken,
  });
  assert.equal(viewStory.status, 200);
  assert.equal(viewStory.data.viewersCount, 1);

  const delStory = await apiReq(`/stories/${storyId}`, {
    method: 'DELETE',
    token: mayaToken,
  });
  assert.equal(delStory.status, 200);

  // Interactive Poll + Emoji Reactions
  const pollPost = await apiReq('/posts', {
    method: 'POST',
    token: mayaToken,
    body: {
      caption: 'Quick community poll',
      poll: {
        question: 'Favorite stack?',
        options: ['MERN', 'Next.js'],
      },
    },
  });
  assert.equal(pollPost.status, 200);
  const pollPostId = pollPost.data.post._id;
  const optionId = pollPost.data.post.poll.options[0]._id;

  const vote = await apiReq(`/posts/${pollPostId}/poll/vote`, {
    method: 'POST',
    token: arjunToken,
    body: { optionId },
  });
  assert.equal(vote.status, 200);
  assert.equal(vote.data.poll.options[0].votes.length, 1);

  const react = await apiReq(`/posts/${pollPostId}/react`, {
    method: 'POST',
    token: arjunToken,
    body: { emoji: '🔥' },
  });
  assert.equal(react.status, 200);
  assert.equal(react.data.activeEmoji, '🔥');
  assert.equal(react.data.reactions.length, 1);

  // Mood status
  const moodRes = await apiReq('/users/mood', {
    method: 'PATCH',
    token: mayaToken,
    body: { emoji: '🚀', text: 'Launching' },
  });
  assert.equal(moodRes.status, 200);
  assert.equal(moodRes.data.mood.text, 'Launching');
});

test('Input validation and server error resilience (no 500s on bad inputs)', async () => {
  // Regex metacharacters in search must return 200, not 500
  const searchUsersSpecial = await apiReq('/users/search?q=c++[(test]', { token: mayaToken });
  assert.equal(searchUsersSpecial.status, 200);

  const searchPostsSpecial = await apiReq('/posts?mode=all&search=c++[(test]', { token: mayaToken });
  assert.equal(searchPostsSpecial.status, 200);

  // Non-string auth payloads must return 400, not TypeError 500
  const badLogin = await apiReq('/auth/login', {
    method: 'POST',
    body: { identifier: 12345, password: null },
  });
  assert.equal(badLogin.status, 400);

  const badReg = await apiReq('/auth/register', {
    method: 'POST',
    body: {
      fullName: 'Bad User',
      username: 'bad user!',
      email: 'not-an-email',
      password: 'password123',
      confirmPassword: 'password123',
    },
  });
  assert.equal(badReg.status, 400);

  // Malformed JSON must return 400, not 500
  const badJsonRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"identifier": "broken"',
  });
  assert.equal(badJsonRes.status, 400);

  // Invalid ObjectId in conversation/poll must return 400, not 500
  const badConvo = await apiReq('/messages/conversations', {
    method: 'POST',
    token: mayaToken,
    body: { recipientId: 'not-an-object-id' },
  });
  assert.equal(badConvo.status, 400);

  // Invalid website URL on profile update must return 400
  const badWebsite = await apiReq('/users/profile', {
    method: 'PUT',
    token: mayaToken,
    body: { website: 'javascript:alert(1)' },
  });
  assert.equal(badWebsite.status, 400);
});

test('Cache-Control headers across static assets and API routes (no 304 responses)', async () => {
  const rootUrl = baseUrl.replace(/\/api$/, '');

  const assetRes = await fetch(`${rootUrl}/seed-assets/post-studio.svg`);
  assert.equal(assetRes.status, 200);
  assert.match(assetRes.headers.get('cache-control') || '', /public, max-age=2592000, immutable/i);
  assert.equal(assetRes.headers.get('etag'), null);

  const tagsRes = await fetch(`${baseUrl}/posts/trending/tags`);
  assert.equal(tagsRes.status, 200);
  assert.match(tagsRes.headers.get('cache-control') || '', /public, max-age=60, stale-while-revalidate=300/i);

  const authMeRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${mayaToken}` },
  });
  assert.equal(authMeRes.status, 200);
  assert.match(authMeRes.headers.get('cache-control') || '', /no-store/i);

  const postsRes = await fetch(`${baseUrl}/posts?mode=all`, {
    headers: { Authorization: `Bearer ${mayaToken}` },
  });
  assert.equal(postsRes.status, 200);
  assert.match(postsRes.headers.get('cache-control') || '', /private, no-cache, must-revalidate/i);
  assert.equal(postsRes.headers.get('etag'), null);
});
