import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Hash, UserPlus, Check, X, Compass } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import PostCard from '../components/PostCard';
import SkeletonPost from '../components/SkeletonPost';
import { routeImporters } from '../utils/prefetch';

const PostModal = lazy(routeImporters.postModal);

export default function ExplorePage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQ = searchParams.get('q') || '';
  const initialTag = searchParams.get('tag') || '';

  const [query, setQuery] = useState(initialQ);
  const [activeTag, setActiveTag] = useState(initialTag);
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingPost, setEditingPost] = useState(null);
  const [followedSet, setFollowedSet] = useState(() => new Set());

  useEffect(() => {
    setQuery(searchParams.get('q') || '');
    setActiveTag(searchParams.get('tag') || '');
  }, [searchParams]);

  useEffect(() => {
    if (user?.following) {
      setFollowedSet(new Set(user.following.map((f) => f._id || f)));
    }
  }, [user]);

  const fetchExplore = useCallback(async () => {
    setLoading(true);
    try {
      const q = searchParams.get('q') || '';
      const tag = searchParams.get('tag') || '';

      const [usersRes, postsRes, tagsRes] = await Promise.all([
        api.get('/users/search', { params: { q, limit: 8 } }),
        api.get('/posts', { params: { mode: 'all', search: q, tag, limit: 15 } }),
        api.get('/posts/trending/tags'),
      ]);

      setUsers((usersRes.data.users || []).filter((u) => u._id !== user?._id));
      setPosts(postsRes.data.posts || []);
      setTags(tagsRes.data.tags || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [searchParams, user?._id, showToast]);

  useEffect(() => {
    fetchExplore();
  }, [fetchExplore]);

  const handleSearch = (e) => {
    e.preventDefault();
    const next = {};
    if (query.trim()) next.q = query.trim();
    if (activeTag) next.tag = activeTag;
    setSearchParams(next);
  };

  const handleSelectTag = (tag) => {
    const next = {};
    if (query.trim()) next.q = query.trim();
    if (tag && tag !== activeTag) next.tag = tag;
    setSearchParams(next);
  };

  const handleFollow = async (targetId) => {
    try {
      const { data } = await api.post(`/users/${targetId}/follow`);
      setFollowedSet((prev) => {
        const next = new Set(prev);
        if (data.isFollowing) next.add(targetId);
        else next.delete(targetId);
        return next;
      });
      refreshUser();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <div className="card" style={{ padding: 18, marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div className="section-icon-badge">
            <Compass size={20} strokeWidth={2.2} />
          </div>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>
            Explore Community
          </h2>
        </div>

        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 10 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search
              size={17}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="search"
              className="input-field"
              style={{ paddingLeft: 40 }}
              placeholder="Search creators, keywords, or topics..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </form>

        {tags.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            {activeTag && (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => handleSelectTag('')}
              >
                <X size={14} /> Clear #{activeTag}
              </button>
            )}
            {tags.map((item) => (
              <button
                key={item.tag}
                type="button"
                className={`btn btn-sm ${
                  activeTag === item.tag ? 'btn-primary' : 'btn-secondary'
                }`}
                onClick={() => handleSelectTag(item.tag)}
              >
                <Hash size={13} />
                {item.tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* People Matches */}
      {users.length > 0 && (
        <div className="card" style={{ padding: 18, marginBottom: 18 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>People</h3>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
              gap: 12,
            }}
          >
            {users.map((person) => {
              const isFollowed = followedSet.has(person._id);
              return (
                <div
                  key={person._id}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <Link
                    to={`/profile/${person.username}`}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}
                  >
                    <Avatar user={person} size={40} />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '0.9rem',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {person.fullName}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        @{person.username}
                      </div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    className={`btn btn-sm ${isFollowed ? 'btn-secondary' : 'btn-primary'}`}
                    onClick={() => handleFollow(person._id)}
                  >
                    {isFollowed ? <Check size={14} /> : <UserPlus size={14} />}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Posts Results */}
      {loading ? (
        <>
          <SkeletonPost />
          <SkeletonPost />
        </>
      ) : posts.length === 0 ? (
        <div className="card" style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
          No matching posts found. Try another keyword or hashtag.
        </div>
      ) : (
        posts.map((post) => (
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
          />
        ))
      )}

      <Suspense fallback={null}>
        {editingPost && (
          <PostModal
            isOpen={Boolean(editingPost)}
            postToEdit={editingPost}
            onClose={() => setEditingPost(null)}
            onSaved={(updatedPost) =>
              setPosts((prev) =>
                prev.map((item) => (item._id === updatedPost._id ? updatedPost : item))
              )
            }
          />
        )}
      </Suspense>
    </div>
  );
}
