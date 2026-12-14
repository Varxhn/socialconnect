import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Sparkles, TrendingUp, UserPlus, Check } from 'lucide-react';
import api from '../services/api';
import Avatar from './Avatar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function RightSidebar() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [tags, setTags] = useState([]);
  const [followingIds, setFollowingIds] = useState(new Set());

  useEffect(() => {
    let active = true;
    async function loadSidebar() {
      try {
        const [sugRes, tagRes] = await Promise.all([
          user ? api.get('/users/suggestions') : Promise.resolve({ data: { users: [] } }),
          api.get('/posts/trending/tags'),
        ]);
        if (!active) return;
        setSuggestions(sugRes.data.users || []);
        setTags(tagRes.data.tags || []);
      } catch (_) {
        // ignore
      }
    }
    loadSidebar();
    return () => {
      active = false;
    };
  }, [user?._id]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(`/explore?q=${encodeURIComponent(query.trim())}`);
  };

  const handleFollow = async (targetId) => {
    try {
      const { data } = await api.post(`/users/${targetId}/follow`);
      setFollowingIds((prev) => {
        const next = new Set(prev);
        if (data.isFollowing) next.add(targetId);
        else next.delete(targetId);
        return next;
      });
      refreshUser();
      showToast(data.isFollowing ? 'Following user' : 'Unfollowed user', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <aside className="right-rail">
      <form onSubmit={handleSearchSubmit} style={{ position: 'relative' }}>
        <Search
          size={17}
          color="var(--text-muted)"
          style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }}
        />
        <input
          type="search"
          className="input-field"
          style={{ paddingLeft: 40, borderRadius: 999 }}
          placeholder="Search people or #tags..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>

      {/* Suggested Creators */}
      <div className="card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div className="section-icon-badge" style={{ width: 32, height: 32, borderRadius: 10 }}>
            <Sparkles size={16} strokeWidth={2.2} />
          </div>
          <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700 }}>Who to follow</h3>
        </div>

        {suggestions.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            You are all caught up with creator suggestions!
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {suggestions.map((person) => {
              const isFollowed = followingIds.has(person._id);
              return (
                <div
                  key={person._id}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
                >
                  <Link
                    to={`/profile/${person.username}`}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}
                  >
                    <Avatar user={person} size={38} />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '0.88rem',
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
                    <span>{isFollowed ? 'Following' : 'Follow'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Trending Hashtags */}
      <div className="card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div className="section-icon-badge section-icon-badge--emerald" style={{ width: 32, height: 32, borderRadius: 10 }}>
            <TrendingUp size={16} strokeWidth={2.2} />
          </div>
          <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 700 }}>Trending Topics</h3>
        </div>

        {tags.length === 0 ? (
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Use #hashtags in your posts to start a trend.
          </p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {tags.map((item) => (
              <Link
                key={item.tag}
                to={`/explore?tag=${encodeURIComponent(item.tag)}`}
                style={{
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                }}
              >
                #{item.tag} · {item.count}
              </Link>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
