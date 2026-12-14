import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ImagePlus, Sparkles, Compass, Users } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import PostCard from '../components/PostCard';
import SkeletonPost from '../components/SkeletonPost';
import StoriesBar from '../components/StoriesBar';
import MoodPicker from '../components/MoodPicker';
import { routeImporters } from '../utils/prefetch';

const PostModal = lazy(routeImporters.postModal);

export default function HomePage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { openComposer, createdPostSignal } = useOutletContext() || {};

  const [mode, setMode] = useState('following');
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [editingPost, setEditingPost] = useState(null);

  const sentinelRef = useRef(null);

  const loadFeed = useCallback(
    async (pageNum = 1, append = false) => {
      if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);

      try {
        const { data } = await api.get('/posts', {
          params: { mode, page: pageNum, limit: 8 },
        });
        setPosts((prev) => (append ? [...prev, ...(data.posts || [])] : data.posts || []));
        setHasMore(Boolean(data.pagination?.hasMore));
        setPage(pageNum);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [mode, showToast]
  );

  useEffect(() => {
    loadFeed(1, false);
  }, [loadFeed]);

  useEffect(() => {
    if (createdPostSignal?.post) {
      setPosts((prev) => [createdPostSignal.post, ...prev]);
    }
  }, [createdPostSignal]);

  // Infinite Scroll Observer
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || loadingMore || loading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadFeed(page + 1, true);
        }
      },
      { rootMargin: '240px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading, page, loadFeed]);

  return (
    <div style={{ maxWidth: 660, margin: '0 auto' }}>
      {/* 24h Stories Bar */}
      <StoriesBar />

      {/* Feed Mode Switcher & Live Vibe */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 18,
          flexWrap: 'wrap',
        }}
      >
        <div
          className="card"
          style={{
            flex: 1,
            minWidth: 220,
            padding: 6,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 6,
            borderRadius: 16,
          }}
        >
          <button
            type="button"
            className={`btn ${mode === 'following' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ borderRadius: 12 }}
            onClick={() => setMode('following')}
          >
            <Users size={16} strokeWidth={2.2} />
            <span>Following</span>
          </button>
          <button
            type="button"
            className={`btn ${mode === 'all' ? 'btn-primary' : 'btn-ghost'}`}
            style={{ borderRadius: 12 }}
            onClick={() => setMode('all')}
          >
            <Compass size={16} strokeWidth={2.2} />
            <span>For You</span>
          </button>
        </div>
        <MoodPicker />
      </div>

      {/* Quick Post Trigger */}
      <div
        className="card"
        style={{
          padding: 16,
          marginBottom: 18,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Avatar user={user} size={42} />
        <button
          type="button"
          onClick={openComposer}
          style={{
            flex: 1,
            textAlign: 'left',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-muted)',
            padding: '11px 16px',
            borderRadius: 999,
            fontSize: '0.94rem',
          }}
        >
          Share a moment, photo, or thought, {user?.fullName?.split(' ')[0]}...
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={openComposer}
          aria-label="Add media post"
        >
          <ImagePlus size={17} />
          <span>Media</span>
        </button>
      </div>

      {/* Posts Stream */}
      {loading ? (
        <>
          <SkeletonPost />
          <SkeletonPost />
        </>
      ) : posts.length === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: 'center' }}>
          <Sparkles size={34} color="var(--accent)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ margin: '0 0 8px' }}>Your Following feed is quiet</h3>
          <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            Follow creators in Explore or switch to the For You tab to see trending community posts.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={() => setMode('all')}>
              Browse For You Feed
            </button>
            <Link to="/explore" className="btn btn-secondary">
              Explore Creators
            </Link>
          </div>
        </div>
      ) : (
        <>
          {posts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              onEdit={(p) => setEditingPost(p)}
              onDeleted={(id) => setPosts((prev) => prev.filter((item) => item._id !== id))}
              onUpdated={(updated) =>
                setPosts((prev) =>
                  prev.map((item) => (item._id === updated._id ? updated : item))
                )
              }
              onSharedCreated={(newPost) => setPosts((prev) => [newPost, ...prev])}
            />
          ))}

          {loadingMore && <SkeletonPost />}

          {hasMore && (
            <div ref={sentinelRef} style={{ textAlign: 'center', padding: 12 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => loadFeed(page + 1, true)}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading more posts...' : 'Load more'}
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
