import api from '../services/api';

export const routeImporters = {
  login: () => import('../pages/LoginPage'),
  register: () => import('../pages/RegisterPage'),
  forgotPassword: () => import('../pages/ForgotPasswordPage'),
  home: () => import('../pages/HomePage'),
  explore: () => import('../pages/ExplorePage'),
  shared: () => import('../pages/SharedPostsPage'),
  notifications: () => import('../pages/NotificationsPage'),
  messages: () => import('../pages/MessagesPage'),
  profile: () => import('../pages/ProfilePage'),
  postDetail: () => import('../pages/PostDetailPage'),
  postModal: () => import('../components/PostModal'),
  commandPalette: () => import('../components/CommandPalette'),
};

const prefetchedChunks = new Set();
const prefetchedData = new Map(); // key -> timestamp

function shouldSkipPrefetch() {
  const conn = typeof navigator !== 'undefined' ? navigator.connection : null;
  return Boolean(conn?.saveData || conn?.effectiveType === '2g');
}

function resolveRouteKey(path = '') {
  if (path === '/' || path === '') return 'home';
  if (path.startsWith('/explore')) return 'explore';
  if (path.startsWith('/shared')) return 'shared';
  if (path.startsWith('/notifications')) return 'notifications';
  if (path.startsWith('/messages')) return 'messages';
  if (path.startsWith('/profile')) return 'profile';
  if (path.startsWith('/posts')) return 'postDetail';
  if (path.startsWith('/login')) return 'login';
  if (path.startsWith('/register')) return 'register';
  if (path.startsWith('/forgot-password')) return 'forgotPassword';
  return null;
}

export function prefetchRouteChunk(pathOrKey) {
  if (shouldSkipPrefetch()) return;
  const key = routeImporters[pathOrKey] ? pathOrKey : resolveRouteKey(pathOrKey);
  if (!key || prefetchedChunks.has(key) || !routeImporters[key]) return;
  prefetchedChunks.add(key);
  routeImporters[key]().catch(() => {
    prefetchedChunks.delete(key);
  });
}

export function prefetchRouteData(path = '', username = '') {
  if (shouldSkipPrefetch()) return;
  const now = Date.now();
  const key = resolveRouteKey(path);
  if (!key) return;

  const last = prefetchedData.get(key) || 0;
  if (now - last < 15000) return;
  prefetchedData.set(key, now);

  if (key === 'explore') {
    api.get('/posts/trending/tags').catch(() => {});
    api.get('/posts', { params: { mode: 'all', search: '', tag: '', limit: 15 } }).catch(() => {});
  } else if (key === 'shared') {
    api.get('/posts/shared', { params: { page: 1, limit: 10, filter: 'all', search: '' } }).catch(() => {});
  } else if (key === 'notifications') {
    api.get('/notifications').catch(() => {});
  } else if (key === 'messages') {
    api.get('/messages/conversations').catch(() => {});
  } else if (key === 'profile' && username) {
    api.get(`/users/${username}`).catch(() => {});
    api.get(`/posts/user/${username}`).catch(() => {});
  }
}

export function prefetchRoute(path, username = '') {
  prefetchRouteChunk(path);
  prefetchRouteData(path, username);
}

export function scheduleIdlePrefetch() {
  if (shouldSkipPrefetch() || typeof window === 'undefined') return () => {};
  const run = () => {
    ['explore', 'shared', 'notifications', 'messages', 'profile', 'postModal', 'commandPalette'].forEach(
      (key) => prefetchRouteChunk(key)
    );
  };

  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(run, { timeout: 2500 });
    return () => window.cancelIdleCallback(id);
  }
  const timer = window.setTimeout(run, 1500);
  return () => window.clearTimeout(timer);
}
