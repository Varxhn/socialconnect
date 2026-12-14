import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

// Lightweight short-lived GET cache to make hover/focus prefetching instantaneous
const getCache = new Map();
const inFlightGets = new Map();
const CACHE_TTL_MS = 12000;

function buildCacheKey(url, params) {
  if (!params) return url;
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k] ?? ''}`)
    .join('&');
  return sorted ? `${url}?${sorted}` : url;
}

export function clearApiCache() {
  getCache.clear();
  inFlightGets.clear();
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('sc_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const method = (config.method || 'get').toLowerCase();
  if (method !== 'get') {
    clearApiCache();
  }
  return config;
});

const rawGet = api.get.bind(api);

api.get = async function cachedGet(url, config = {}) {
  const cacheable =
    !config.skipCache &&
    (url.startsWith('/posts') ||
      url.startsWith('/users/') ||
      url.startsWith('/notifications') ||
      url.startsWith('/messages/conversations') ||
      url.startsWith('/stories'));

  if (!cacheable) {
    return rawGet(url, config);
  }

  const key = buildCacheKey(url, config.params);
  const cached = getCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.response;
  }

  if (inFlightGets.has(key)) {
    return inFlightGets.get(key);
  }

  const promise = rawGet(url, config)
    .then((res) => {
      getCache.set(key, { ts: Date.now(), response: res });
      inFlightGets.delete(key);
      return res;
    })
    .catch((err) => {
      inFlightGets.delete(key);
      throw err;
    });

  inFlightGets.set(key, promise);
  return promise;
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.message ||
      error.message ||
      'Something went wrong. Please try again.';
    return Promise.reject(new Error(message));
  }
);

export function resolveMediaUrl(url = '') {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:')
  ) {
    return url;
  }
  const socketUrl = import.meta.env.VITE_SOCKET_URL || '';
  if (socketUrl && url.startsWith('/')) {
    return `${socketUrl}${url}`;
  }
  return url;
}

export default api;
