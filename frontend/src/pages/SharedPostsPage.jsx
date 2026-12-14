import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Repeat2,
  Search,
  MessageSquareQuote,
  Layers,
  List,
  Grid,
  Sparkles,
  Compass,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import PostCard from '../components/PostCard';
import SkeletonPost from '../components/SkeletonPost';
import { routeImporters } from '../utils/prefetch';

const PostModal = lazy(routeImporters.postModal);

export default function SharedPostsPage() {
  const { showToast } = useToast();

  const [posts, setPosts] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'commentary'
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [viewLayout, setViewLayout] = useState('list');
  const [editingPost, setEditingPost] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadSharedPosts = useCallback(
    async (pageNum = 1, append = false) => {
      if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);

      try {
        const { data } = await api.get('/posts/shared', {
          params: {
            page: pageNum,
            limit: 10,
            filter: filterMode,
            search: debouncedSearch,
          },
        });
        setPosts((prev) => (append ? [...prev, ...(data.posts || [])] : data.posts || []));
        setTotal(data.pagination?.total ?? (data.posts?.length || 0));
        setHasMore(Boolean(data.pagination?.hasMore));
        setPage(pageNum);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [filterMode, debouncedSearch, showToast]
  );

  useEffect(() => {
    loadSharedPosts(1, false);
  }, [loadSharedPosts]);

  return (
    <div style={{ maxWidth: 680, margin: '0 auto' }}>
      {/* Header Banner */}
      <div className="card" style={{ padding: 20, marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="section-icon-badge section-icon-badge--sky">
              <Repeat2 size={20} strokeWidth={2.2} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
                  Shared Posts
                </h2>
                <span className="count-pill">{total}</span>
              </div>
              <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Posts you&apos;ve reposted and shared with your followers
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`btn btn-sm icon-toggle-btn ${viewLayout === 'list' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setViewLayout('list')}
              aria-label="List view"
              title="List view"
            >
              <List size={15} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              className={`btn btn-sm icon-toggle-btn ${viewLayout === 'grid' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setViewLayout('grid')}
              aria-label="Grid gallery view"
              title="Grid view"
            >
              <Grid size={15} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Filter Pills & Search */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className={`btn btn-sm ${filterMode === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFilterMode('all')}
            >
              <Layers size={14} strokeWidth={2.2} />
              <span>All Shared</span>
            </button>
            <button
              type="button"
              className={`btn btn-sm ${filterMode === 'commentary' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setFilterMode('commentary')}
            >
              <MessageSquareQuote size={14} strokeWidth={2.2} />
              <span>With Thoughts</span>
            </button>
          </div>

          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search
              size={16}
              strokeWidth={2.1}
              color="var(--text-muted)"
              style={{
                position: 'absolute',
                left: 13,
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="search"
              className="input-field"
              style={{ padding: '8px 12px 8px 36px', fontSize: '0.86rem', borderRadius: 12 }}
              placeholder="Search your shared captions or #tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Shared Posts Stream */}
      {loading ? (
        <>
          <SkeletonPost />
          <SkeletonPost />
        </>
      ) : posts.length === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: 'center' }}>
          <div
            className="section-icon-badge section-icon-badge--sky"
            style={{ width: 54, height: 54, borderRadius: 16, margin: '0 auto 14px' }}
          >
            <Repeat2 size={26} strokeWidth={2.1} />
          </div>
          <h3 style={{ margin: '0 0 8px' }}>
            {debouncedSearch || filterMode === 'commentary'
              ? 'No matching shared posts'
              : 'You haven’t shared any posts yet'}
          </h3>
          <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            {debouncedSearch || filterMode === 'commentary'
              ? 'Try clearing your search or switching back to All Shared.'
              : 'Tap the Share icon on any post in your feed or Explore to repost it here.'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/" className="btn btn-primary">
              <Sparkles size={16} strokeWidth={2.1} />
              <span>Browse Feed</span>
            </Link>
            <Link to="/explore" className="btn btn-secondary">
              <Compass size={16} strokeWidth={2.1} />
              <span>Explore Community</span>
            </Link>
          </div>
        </div>
      ) : viewLayout === 'grid' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(205px, 1fr))',
            gap: 12,
          }}
        >
          {posts.map((post) => {
            const thumb = post.media?.[0] || post.sharedFrom?.media?.[0];
            const previewText =
              post.caption || post.sharedFrom?.caption || 'Shared post';
            return (
              <Link
                key={post._id}
                to={`/posts/${post._id}`}
                className="card"
                style={{
                  height: 224,
                  overflow: 'hidden',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: thumb ? 0 : 16,
                  background: 'var(--bg-elevated)',
                }}
              >
                <span className="grid-shared-badge" title="Shared post">
                  <Repeat2 size={13} strokeWidth={2.3} />
                  <span>@{post.sharedFrom?.author?.username || 'shared'}</span>
                </span>
                {thumb ? (
                  thumb.type === 'video' ? (
                    <video
                      src={resolveMediaUrl(thumb.url)}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <img
                      src={resolveMediaUrl(thumb.url)}
                      alt="Shared post thumbnail"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  )
                ) : (
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.88rem',
                      color: 'var(--text-secondary)',
                      textAlign: 'center',
                      lineHeight: 1.5,
                    }}
                  >
                    {previewText.slice(0, 120)}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      ) : (
        <>
          {posts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              onEdit={(p) => setEditingPost(p)}
              onDeleted={(id) => {
                setPosts((prev) => prev.filter((item) => item._id !== id));
                setTotal((t) => Math.max(0, t - 1));
              }}
              onUpdated={(updated) =>
                setPosts((prev) =>
                  prev.map((item) => (item._id === updated._id ? updated : item))
                )
              }
              onSharedCreated={(newPost) => {
                setPosts((prev) => [newPost, ...prev]);
                setTotal((t) => t + 1);
              }}
            />
          ))}

          {hasMore && (
            <div style={{ textAlign: 'center', padding: 12 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => loadSharedPosts(page + 1, true)}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading more...' : 'Load more shared posts'}
              </button>
            </div>
          )}
        </>
      )}

      <Suspense fallback={null}>
        {editingPost && (
          <PostModal
            isOpen={Boolean(editingPost)}
            postToEdit={editingPost}
            onClose={() => setEditingPost(null)}
            onSaved={(updatedPost) => {
              setPosts((prev) =>
                prev.map((item) => (item._id === updatedPost._id ? updatedPost : item))
              );
            }}
          />
        )}
      </Suspense>
    </div>
  );
}
