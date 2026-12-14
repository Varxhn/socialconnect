import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  Repeat2,
  Bookmark,
  MoreHorizontal,
  Edit3,
  Trash2,
  ChevronLeft,
  ChevronRight,
  BadgeCheck,
  Send,
  SmilePlus,
  CheckCircle2,
  BarChart3,
} from 'lucide-react';
import Avatar from './Avatar';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import { formatTimeAgo } from '../hooks/useTimeAgo';
import ShareModal from './ShareModal';

function renderCaptionWithTags(caption = '') {
  if (!caption) return null;
  const parts = caption.split(/(#[a-zA-Z0-9_]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('#') && part.length > 1) {
      const tag = part.slice(1).toLowerCase();
      return (
        <Link
          key={idx}
          to={`/explore?tag=${encodeURIComponent(tag)}`}
          style={{ color: 'var(--accent)', fontWeight: 600 }}
        >
          {part}
        </Link>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export default function PostCard({
  post,
  onEdit,
  onDeleted,
  onUpdated,
  onSharedCreated,
  defaultOpenComments = false,
}) {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const socketCtx = useSocket();
  const socket = socketCtx?.socket;
  const onlineIds = socketCtx?.onlineUserIds || [];

  const [likes, setLikes] = useState(post.likes || []);
  const [reactions, setReactions] = useState(post.reactions || []);
  const [poll, setPoll] = useState(post.poll || null);
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
  const [comments, setComments] = useState(post.comments || []);

  useEffect(() => {
    setPoll(post.poll || null);
    setReactions(post.reactions || []);
    setLikes(post.likes || []);
    setComments(post.comments || []);
    setShareCount(post.shareCount || 0);
  }, [post._id, post.poll, post.reactions, post.likes, post.comments, post.shareCount]);

  useEffect(() => {
    if (!socket || !post.poll) return;
    const onPollUpdated = ({ postId, poll: nextPoll }) => {
      if (postId === post._id) {
        setPoll(nextPoll);
      }
    };
    socket.on('post:pollUpdated', onPollUpdated);
    return () => socket.off('post:pollUpdated', onPollUpdated);
  }, [socket, post._id, post.poll]);
  const [shareCount, setShareCount] = useState(post.shareCount || 0);
  const [showComments, setShowComments] = useState(defaultOpenComments);
  const [commentText, setCommentText] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mediaIdx, setMediaIdx] = useState(0);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const isOwner = user && post.author?._id === user._id;
  const isLiked = user ? likes.some((id) => (id?._id || id) === user._id) : false;
  const isSaved = user
    ? (user.savedPosts || []).some((id) => (id?._id || id) === post._id)
    : false;
  const isAuthorOnline = onlineIds.includes(post.author?._id);

  const mediaList = post.media || [];
  const activeMedia = mediaList[mediaIdx];

  const handleToggleLike = async () => {
    if (!user) {
      showToast('Sign in to like posts.', 'error');
      return;
    }
    const prevLikes = likes;
    const optimistic = isLiked
      ? likes.filter((id) => (id?._id || id) !== user._id)
      : [...likes, user._id];
    setLikes(optimistic);

    try {
      const { data } = await api.post(`/posts/${post._id}/like`);
      setLikes(data.likes);
    } catch (err) {
      setLikes(prevLikes);
      showToast(err.message, 'error');
    }
  };

  const handleReact = async (emoji) => {
    if (!user) {
      showToast('Sign in to react to posts.', 'error');
      return;
    }
    setReactionPickerOpen(false);
    try {
      const { data } = await api.post(`/posts/${post._id}/react`, { emoji });
      setReactions(data.reactions || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleVotePoll = async (optionId) => {
    if (!user) {
      showToast('Sign in to vote in polls.', 'error');
      return;
    }
    try {
      const { data } = await api.post(`/posts/${post._id}/poll/vote`, { optionId });
      setPoll(data.poll);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const myReaction = user
    ? reactions.find((r) => (r.user?._id || r.user) === user._id)?.emoji
    : null;
  const reactionCounts = reactions.reduce((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {});
  const totalPollVotes = poll?.options?.reduce((sum, opt) => sum + (opt.votes?.length || 0), 0) || 0;

  const handleToggleSave = async () => {
    if (!user) {
      showToast('Sign in to save posts.', 'error');
      return;
    }
    try {
      const { data } = await api.post(`/posts/${post._id}/save`);
      setUser((prev) => (prev ? { ...prev, savedPosts: data.savedPosts } : prev));
      showToast(data.saved ? 'Saved to bookmarks' : 'Removed from bookmarks', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSendingComment(true);
    try {
      const { data } = await api.post(`/posts/${post._id}/comments`, {
        text: commentText,
      });
      setComments(data.comments);
      setCommentText('');
      setShowComments(true);
      onUpdated?.({ ...post, comments: data.comments });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      const { data } = await api.delete(`/posts/${post._id}/comments/${commentId}`);
      setComments(data.comments);
      showToast('Comment removed', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeletePost = async () => {
    setMenuOpen(false);
    try {
      await api.delete(`/posts/${post._id}`);
      showToast('Post deleted', 'info');
      onDeleted?.(post._id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <article className="card animate-in" style={{ padding: 18, marginBottom: 18 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Link
          to={post.author?.username ? `/profile/${post.author.username}` : '#'}
          style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}
        >
          <Avatar
            user={post.author}
            size={42}
            showOnline
            isOnline={isAuthorOnline}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                {post.author?.fullName || 'Unknown User'}
              </span>
              {post.author?.isVerified && (
                <BadgeCheck size={15} color="var(--accent)" aria-label="Verified" />
              )}
              {post.author?.mood?.text && (
                <span
                  style={{
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'var(--accent-soft)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {post.author.mood.emoji} {post.author.mood.text}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              @{post.author?.username || 'unknown'} · {formatTimeAgo(post.createdAt)}
            </div>
          </div>
        </Link>

        {isOwner && (
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Post actions"
            >
              <MoreHorizontal size={19} />
            </button>

            {menuOpen && (
              <div
                className="card"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '100%',
                  width: 158,
                  padding: 6,
                  zIndex: 20,
                  background: 'var(--bg-elevated)',
                }}
              >
                <button
                  type="button"
                  className="nav-item"
                  style={{ padding: '9px 10px', fontSize: '0.86rem' }}
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit?.(post);
                  }}
                >
                  <Edit3 size={15} />
                  Edit post
                </button>
                <button
                  type="button"
                  className="nav-item"
                  style={{ padding: '9px 10px', fontSize: '0.86rem', color: 'var(--danger)' }}
                  onClick={handleDeletePost}
                >
                  <Trash2 size={15} />
                  Delete post
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Caption */}
      {post.caption && (
        <p
          style={{
            margin: '14px 0 0',
            lineHeight: 1.58,
            fontSize: '0.96rem',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {renderCaptionWithTags(post.caption)}
        </p>
      )}

      {/* Interactive Poll */}
      {poll && poll.options?.length > 0 && (
        <div
          style={{
            marginTop: 14,
            padding: 14,
            borderRadius: 16,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {poll.question && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                fontWeight: 700,
                fontSize: '0.94rem',
                marginBottom: 10,
              }}
            >
              <BarChart3 size={16} color="var(--accent)" />
              <span>{poll.question}</span>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {poll.options.map((opt) => {
              const voteCount = opt.votes?.length || 0;
              const pct = totalPollVotes > 0 ? Math.round((voteCount / totalPollVotes) * 100) : 0;
              const isSelected = user
                ? (opt.votes || []).some((id) => (id?._id || id) === user._id)
                : false;

              return (
                <button
                  key={opt._id}
                  type="button"
                  onClick={() => handleVotePoll(opt._id)}
                  style={{
                    position: 'relative',
                    width: '100%',
                    textAlign: 'left',
                    padding: '10px 14px',
                    borderRadius: 12,
                    border: isSelected
                      ? '1px solid var(--accent)'
                      : '1px solid var(--border-subtle)',
                    background: 'var(--bg-secondary)',
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: `${pct}%`,
                      background: isSelected
                        ? 'rgba(124, 92, 255, 0.25)'
                        : 'rgba(148, 163, 184, 0.14)',
                      transition: 'width 0.35s ease',
                    }}
                  />
                  <span
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      fontWeight: isSelected ? 700 : 500,
                      fontSize: '0.9rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    {isSelected && <CheckCircle2 size={15} color="var(--accent)" />}
                    {opt.text}
                  </span>
                  <span
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: isSelected ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {pct}%
                  </span>
                </button>
              );
            })}
          </div>
          <div style={{ marginTop: 8, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            {totalPollVotes} {totalPollVotes === 1 ? 'vote' : 'votes'} · Live poll
          </div>
        </div>
      )}

      {/* Media Carousel */}
      {mediaList.length > 0 && activeMedia && (
        <div
          style={{
            position: 'relative',
            marginTop: 14,
            borderRadius: 16,
            overflow: 'hidden',
            border: '1px solid var(--border-subtle)',
            background: '#05070c',
          }}
        >
          {activeMedia.type === 'video' ? (
            <video
              src={resolveMediaUrl(activeMedia.url)}
              controls
              style={{ width: '100%', maxHeight: 460, objectFit: 'contain' }}
            />
          ) : (
            <img
              src={resolveMediaUrl(activeMedia.url)}
              alt="Post attachment"
              style={{ width: '100%', maxHeight: 480, objectFit: 'cover' }}
            />
          )}

          {mediaList.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setMediaIdx((prev) => (prev - 1 + mediaList.length) % mediaList.length)
                }
                aria-label="Previous media"
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  border: 'none',
                  background: 'rgba(0,0,0,0.62)',
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => setMediaIdx((prev) => (prev + 1) % mediaList.length)}
                aria-label="Next media"
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  border: 'none',
                  background: 'rgba(0,0,0,0.62)',
                  color: '#fff',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <ChevronRight size={18} />
              </button>

              <div
                style={{
                  position: 'absolute',
                  bottom: 10,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  gap: 6,
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: 'rgba(0,0,0,0.55)',
                }}
              >
                {mediaList.map((_, i) => (
                  <span
                    key={i}
                    style={{
                      width: i === mediaIdx ? 16 : 6,
                      height: 6,
                      borderRadius: 999,
                      background: i === mediaIdx ? '#fff' : 'rgba(255,255,255,0.45)',
                      transition: 'width 0.2s ease',
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Shared / Reposted Embed */}
      {post.sharedFrom && (
        <Link
          to={`/posts/${post.sharedFrom._id}`}
          style={{
            display: 'block',
            marginTop: 14,
            padding: 14,
            borderRadius: 14,
            border: '1px solid var(--border-strong)',
            background: 'var(--bg-elevated)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Avatar user={post.sharedFrom.author} size={26} />
            <strong style={{ fontSize: '0.88rem' }}>{post.sharedFrom.author?.fullName}</strong>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              @{post.sharedFrom.author?.username}
            </span>
          </div>
          {post.sharedFrom.caption && (
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {post.sharedFrom.caption}
            </p>
          )}
          {post.sharedFrom.media?.[0] && (
            <img
              src={resolveMediaUrl(post.sharedFrom.media[0].url)}
              alt="Shared post media"
              style={{
                marginTop: 10,
                borderRadius: 10,
                maxHeight: 240,
                width: '100%',
                objectFit: 'cover',
              }}
            />
          )}
        </Link>
      )}

      {/* Reaction Summary Pills */}
      {Object.keys(reactionCounts).length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          {Object.entries(reactionCounts).map(([emoji, count]) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handleReact(emoji)}
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                border:
                  myReaction === emoji
                    ? '1px solid var(--accent)'
                    : '1px solid var(--border-subtle)',
                background: myReaction === emoji ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                fontSize: '0.8rem',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <span>{emoji}</span>
              <span>{count}</span>
            </button>
          ))}
        </div>
      )}

      {/* Actions */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 14,
          paddingTop: 10,
          borderTop: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={handleToggleLike}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: isLiked ? 'var(--like-color)' : 'var(--text-secondary)',
              fontWeight: 600,
              fontSize: '0.88rem',
            }}
          >
            <Heart
              size={19}
              fill={isLiked ? 'var(--like-color)' : 'none'}
              color={isLiked ? 'var(--like-color)' : 'currentColor'}
            />
            <span>{likes.length}</span>
          </button>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setReactionPickerOpen((p) => !p)}
              aria-label="React with emoji"
              style={{
                color: myReaction ? 'var(--accent)' : 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.9rem',
              }}
            >
              {myReaction ? <span>{myReaction}</span> : <SmilePlus size={18} />}
            </button>

            {reactionPickerOpen && (
              <div
                className="card animate-in"
                style={{
                  position: 'absolute',
                  bottom: '115%',
                  left: 0,
                  display: 'flex',
                  gap: 4,
                  padding: '6px 8px',
                  borderRadius: 999,
                  background: 'var(--bg-elevated)',
                  zIndex: 25,
                }}
              >
                {['❤️', '🔥', '😂', '🤯', '👏'].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleReact(emoji)}
                    style={{
                      border: 'none',
                      background: myReaction === emoji ? 'var(--accent-soft)' : 'transparent',
                      borderRadius: '50%',
                      width: 32,
                      height: 32,
                      fontSize: '1.1rem',
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn-ghost"
            onClick={() => setShowComments((prev) => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: 'var(--text-secondary)',
              fontWeight: 600,
              fontSize: '0.88rem',
            }}
          >
            <MessageCircle size={19} />
            <span>{comments.length}</span>
          </button>

          <button
            type="button"
            className="btn-ghost"
            onClick={() => setShareModalOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: 'var(--text-secondary)',
              fontWeight: 600,
              fontSize: '0.88rem',
            }}
          >
            <Repeat2 size={19} />
            <span>{shareCount}</span>
          </button>
        </div>

        <button
          type="button"
          className="btn-ghost"
          onClick={handleToggleSave}
          aria-label={isSaved ? 'Remove bookmark' : 'Save post'}
          style={{ color: isSaved ? 'var(--accent)' : 'var(--text-secondary)' }}
        >
          <Bookmark size={19} fill={isSaved ? 'var(--accent)' : 'none'} />
        </button>
      </div>

      {/* Comments Drawer */}
      {showComments && (
        <div
          style={{
            marginTop: 12,
            paddingTop: 12,
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          {comments.length === 0 ? (
            <p style={{ margin: '0 0 10px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              No comments yet. Start the conversation!
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 12 }}>
              {comments.map((c) => {
                const canDelete =
                  user &&
                  (c.user?._id === user._id || post.author?._id === user._id);
                return (
                  <div
                    key={c._id}
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-start',
                      padding: '8px 10px',
                      borderRadius: 12,
                      background: 'var(--bg-elevated)',
                    }}
                  >
                    <Link to={c.user?.username ? `/profile/${c.user.username}` : '#'}>
                      <Avatar user={c.user} size={30} />
                    </Link>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Link
                          to={c.user?.username ? `/profile/${c.user.username}` : '#'}
                          style={{ fontWeight: 600, fontSize: '0.84rem' }}
                        >
                          {c.user?.fullName || 'User'}
                        </Link>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {formatTimeAgo(c.createdAt)}
                        </span>
                      </div>
                      <p style={{ margin: '2px 0 0', fontSize: '0.87rem', lineHeight: 1.45 }}>
                        {c.text}
                      </p>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: 4, color: 'var(--text-muted)' }}
                        onClick={() => handleDeleteComment(c._id)}
                        aria-label="Delete comment"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {user && (
            <form onSubmit={handleAddComment} style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="input-field"
                style={{ padding: '9px 12px', fontSize: '0.88rem' }}
                placeholder="Write a comment..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={600}
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={sendingComment || !commentText.trim()}
                aria-label="Send comment"
              >
                <Send size={15} />
              </button>
            </form>
          )}
        </div>
      )}

      <ShareModal
        post={shareModalOpen ? post : null}
        onClose={() => setShareModalOpen(false)}
        onShared={(newPost, updatedShareCount) => {
          setShareCount(updatedShareCount);
          onSharedCreated?.(newPost);
        }}
      />
    </article>
  );
}
