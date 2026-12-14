import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  MapPin,
  Link as LinkIcon,
  Calendar,
  Edit3,
  MessageCircle,
  UserPlus,
  UserCheck,
  BadgeCheck,
  Bookmark,
  Repeat2,
  FileText,
  Grid,
  List,
  X,
  Camera,
  Trash2,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import PostCard from '../components/PostCard';
import SkeletonPost from '../components/SkeletonPost';
import { routeImporters } from '../utils/prefetch';

const PostModal = lazy(routeImporters.postModal);

export default function ProfilePage() {
  const { username } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: currentUser, refreshUser, setUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [sharedPosts, setSharedPosts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    ['posts', 'shared', 'saved'].includes(initialTab) ? initialTab : 'posts'
  );
  const [viewLayout, setViewLayout] = useState('list');
  const [editingPost, setEditingPost] = useState(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [connectionsModal, setConnectionsModal] = useState(null); // { title, users }

  // Edit profile form state
  const [editForm, setEditForm] = useState({
    fullName: '',
    username: '',
    bio: '',
    location: '',
    website: '',
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [coverPreview, setCoverPreview] = useState('');
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [removeCoverImage, setRemoveCoverImage] = useState(false);
  const [removingMedia, setRemovingMedia] = useState(''); // 'avatar' | 'coverImage' | ''
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview('');
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  useEffect(() => {
    if (!coverFile) {
      setCoverPreview('');
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  const isOwnProfile =
    currentUser && profile && currentUser._id === profile._id;

  const loadProfile = useCallback(async () => {
    const target = username || currentUser?.username;
    if (!target) return;
    setLoading(true);
    try {
      const [profRes, postsRes, sharedRes] = await Promise.all([
        api.get(`/users/${target}`),
        api.get(`/posts/user/${target}`, { params: { type: 'original', limit: 30 } }),
        api.get(`/posts/user/${target}`, { params: { type: 'shared', limit: 30 } }),
      ]);
      setProfile(profRes.data.user);
      setIsFollowing(Boolean(profRes.data.isFollowing));
      setPosts(postsRes.data.posts || []);
      setSharedPosts(sharedRes.data.posts || []);

      if (currentUser && profRes.data.user._id === currentUser._id) {
        const savedRes = await api.get('/users/saved');
        setSavedPosts(savedRes.data.posts || []);
      } else {
        setSavedPosts([]);
      }
    } catch (err) {
      showToast(err.message, 'error');
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [username, currentUser?._id, currentUser?.username, showToast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'shared') setActiveTab('shared');
    else if (tabParam === 'saved' && isOwnProfile) setActiveTab('saved');
    else if (!tabParam) setActiveTab('posts');
  }, [username, searchParams, isOwnProfile]);

  const handleSelectTab = (tab) => {
    setActiveTab(tab);
    if (tab === 'posts') setSearchParams({}, { replace: true });
    else setSearchParams({ tab }, { replace: true });
  };

  const openEditProfile = () => {
    setEditForm({
      fullName: profile.fullName || '',
      username: profile.username || '',
      bio: profile.bio || '',
      location: profile.location || '',
      website: profile.website || '',
    });
    setAvatarFile(null);
    setCoverFile(null);
    setRemoveAvatar(false);
    setRemoveCoverImage(false);
    setEditModalOpen(true);
  };

  const handleQuickDeleteMedia = async (field) => {
    setRemovingMedia(field);
    try {
      const payload =
        field === 'avatar' ? { removeAvatar: true } : { removeCoverImage: true };
      const { data } = await api.put('/users/profile', payload);
      setProfile(data.user);
      setUser(data.user);
      showToast(
        field === 'avatar' ? 'Profile avatar deleted.' : 'Cover image deleted.',
        'info'
      );
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRemovingMedia('');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const fullName = editForm.fullName.trim();
    const cleanUsername = editForm.username.trim().toLowerCase();
    const cleanWebsite = editForm.website.trim();

    if (fullName.length < 2 || fullName.length > 60) {
      showToast('Full name must be between 2 and 60 characters.', 'error');
      return;
    }
    if (!/^[a-z0-9._]{3,30}$/.test(cleanUsername)) {
      showToast(
        'Username must be 3-30 characters and contain only letters, numbers, dots, or underscores.',
        'error'
      );
      return;
    }
    if (cleanWebsite && !/^https?:\/\/\S+$/i.test(cleanWebsite)) {
      showToast('Website URL must start with http:// or https://.', 'error');
      return;
    }

    setSavingProfile(true);
    try {
      const formData = new FormData();
      formData.append('fullName', fullName);
      formData.append('username', cleanUsername);
      formData.append('bio', editForm.bio.trim());
      formData.append('location', editForm.location.trim());
      formData.append('website', cleanWebsite);
      if (avatarFile) formData.append('avatar', avatarFile);
      else if (removeAvatar) formData.append('removeAvatar', 'true');

      if (coverFile) formData.append('coverImage', coverFile);
      else if (removeCoverImage) formData.append('removeCoverImage', 'true');

      const { data } = await api.put('/users/profile', formData);
      setProfile(data.user);
      setUser(data.user);
      showToast('Profile updated!', 'success');
      setEditModalOpen(false);
      if (data.user.username !== username) {
        navigate(`/profile/${data.user.username}`, { replace: true });
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleFollow = async () => {
    try {
      const { data } = await api.post(`/users/${profile._id}/follow`);
      setIsFollowing(data.isFollowing);
      setProfile((prev) => {
        if (!prev) return prev;
        const nextFollowers = data.isFollowing
          ? [...(prev.followers || []), currentUser]
          : (prev.followers || []).filter((f) => f._id !== currentUser._id);
        return { ...prev, followers: nextFollowers };
      });
      refreshUser();
      showToast(
        data.isFollowing ? `Following @${profile.username}` : `Unfollowed @${profile.username}`,
        'info'
      );
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleStartMessage = async () => {
    try {
      const { data } = await api.post('/messages/conversations', {
        recipientId: profile._id,
      });
      navigate(`/messages?conversation=${data.conversation._id}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div className="skeleton" style={{ height: 220, borderRadius: 20, marginBottom: 18 }} />
        <SkeletonPost />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="card" style={{ maxWidth: 640, margin: '0 auto', padding: 40, textAlign: 'center' }}>
        <h2 style={{ marginTop: 0 }}>Profile not found</h2>
        <p style={{ color: 'var(--text-secondary)' }}>
          The user you are looking for does not exist.
        </p>
        <Link to="/" className="btn btn-primary">
          Back to Home
        </Link>
      </div>
    );
  }

  const displayedPosts =
    activeTab === 'saved'
      ? savedPosts
      : activeTab === 'shared'
        ? sharedPosts
        : posts;

  const handlePostDeleted = (id) => {
    setPosts((prev) => prev.filter((item) => item._id !== id));
    setSharedPosts((prev) => prev.filter((item) => item._id !== id));
    setSavedPosts((prev) => prev.filter((item) => item._id !== id));
  };

  const handlePostUpdated = (updated) => {
    const applyUpdate = (list) =>
      list.map((item) => (item._id === updated._id ? updated : item));
    setPosts(applyUpdate);
    setSharedPosts(applyUpdate);
    setSavedPosts(applyUpdate);
  };

  return (
    <div style={{ maxWidth: 740, margin: '0 auto' }}>
      {/* Cover + Identity Card */}
      <div className="card" style={{ overflow: 'hidden', marginBottom: 20 }}>
        <div
          style={{
            height: 200,
            background: profile.coverImage
              ? `url(${resolveMediaUrl(profile.coverImage)}) center/cover no-repeat`
              : 'var(--accent-gradient)',
            position: 'relative',
          }}
        >
          {isOwnProfile && profile.coverImage && (
            <button
              type="button"
              onClick={() => handleQuickDeleteMedia('coverImage')}
              disabled={removingMedia === 'coverImage'}
              aria-label="Delete cover image"
              title="Delete cover image"
              style={{
                position: 'absolute',
                top: 14,
                right: 14,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 12px',
                borderRadius: 999,
                border: '1px solid rgba(255, 255, 255, 0.24)',
                background: 'rgba(9, 11, 16, 0.72)',
                backdropFilter: 'blur(8px)',
                color: '#fff',
                fontSize: '0.8rem',
                fontWeight: 600,
              }}
            >
              <Trash2 size={14} strokeWidth={2.2} />
              <span>{removingMedia === 'coverImage' ? 'Deleting...' : 'Delete Cover'}</span>
            </button>
          )}
        </div>

        <div style={{ padding: '0 22px 22px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 12,
              marginTop: -46,
              marginBottom: 14,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ position: 'relative' }}>
              <div
                style={{
                  border: '4px solid var(--bg-secondary)',
                  borderRadius: '999px',
                  background: 'var(--bg-secondary)',
                }}
              >
                <Avatar user={profile} size={94} />
              </div>
              {isOwnProfile && profile.avatar && (
                <button
                  type="button"
                  onClick={() => handleQuickDeleteMedia('avatar')}
                  disabled={removingMedia === 'avatar'}
                  aria-label="Delete avatar"
                  title="Delete avatar"
                  style={{
                    position: 'absolute',
                    right: 0,
                    bottom: 2,
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    border: '2px solid var(--bg-secondary)',
                    background: 'var(--danger)',
                    color: '#fff',
                    display: 'grid',
                    placeItems: 'center',
                    boxShadow: '0 4px 10px rgba(0, 0, 0, 0.35)',
                  }}
                >
                  <Trash2 size={13} strokeWidth={2.3} />
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: 10, paddingTop: 52 }}>
              {isOwnProfile ? (
                <button type="button" className="btn btn-secondary" onClick={openEditProfile}>
                  <Edit3 size={16} />
                  <span>Edit Profile</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className={`btn ${isFollowing ? 'btn-secondary' : 'btn-primary'}`}
                    onClick={handleToggleFollow}
                  >
                    {isFollowing ? <UserCheck size={16} /> : <UserPlus size={16} />}
                    <span>{isFollowing ? 'Following' : 'Follow'}</span>
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={handleStartMessage}>
                    <MessageCircle size={16} />
                    <span>Message</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800 }}>
              {profile.fullName}
            </h1>
            {profile.isVerified && <BadgeCheck size={19} color="var(--accent)" />}
            {profile.mood?.text && (
              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: 'var(--accent-soft)',
                }}
              >
                {profile.mood.emoji} {profile.mood.text}
              </span>
            )}
          </div>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.92rem', marginTop: 2 }}>
            @{profile.username}
          </div>

          {profile.bio && (
            <p style={{ margin: '12px 0 0', lineHeight: 1.55, fontSize: '0.95rem' }}>
              {profile.bio}
            </p>
          )}

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 16,
              marginTop: 12,
              fontSize: '0.85rem',
              color: 'var(--text-secondary)',
            }}
          >
            {profile.location && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={15} /> {profile.location}
              </span>
            )}
            {profile.website && /^https?:\/\//i.test(profile.website) && (
              <a
                href={profile.website}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  color: 'var(--accent)',
                }}
              >
                <LinkIcon size={15} /> {profile.website}
              </a>
            )}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Calendar size={15} /> Joined{' '}
              {new Date(profile.createdAt).toLocaleDateString(undefined, {
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>

          {/* Stats */}
          <div
            style={{
              display: 'flex',
              gap: 24,
              flexWrap: 'wrap',
              marginTop: 16,
              paddingTop: 14,
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => handleSelectTab('posts')}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'inherit',
                fontSize: '0.96rem',
              }}
            >
              <strong>{posts.length}</strong>{' '}
              <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Posts</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('shared')}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'inherit',
                fontSize: '0.96rem',
              }}
            >
              <strong>{sharedPosts.length}</strong>{' '}
              <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Shared</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setConnectionsModal({
                  title: 'Followers',
                  users: profile.followers || [],
                })
              }
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'inherit',
                fontSize: '0.96rem',
              }}
            >
              <strong>{profile.followers?.length || 0}</strong>{' '}
              <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Followers</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setConnectionsModal({
                  title: 'Following',
                  users: profile.following || [],
                })
              }
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'inherit',
                fontSize: '0.96rem',
              }}
            >
              <strong>{profile.following?.length || 0}</strong>{' '}
              <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Following</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs & View Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 16,
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'posts' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => handleSelectTab('posts')}
          >
            <FileText size={14} strokeWidth={2.2} />
            <span>Posts ({posts.length})</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'shared' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => handleSelectTab('shared')}
          >
            <Repeat2 size={14} strokeWidth={2.2} />
            <span>Shared ({sharedPosts.length})</span>
          </button>
          {isOwnProfile && (
            <button
              type="button"
              className={`btn btn-sm ${activeTab === 'saved' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleSelectTab('saved')}
            >
              <Bookmark size={14} strokeWidth={2.2} />
              <span>Saved ({savedPosts.length})</span>
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`btn btn-sm icon-toggle-btn ${viewLayout === 'list' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewLayout('list')}
            aria-label="List view"
          >
            <List size={15} strokeWidth={2.2} />
          </button>
          <button
            type="button"
            className={`btn btn-sm icon-toggle-btn ${viewLayout === 'grid' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setViewLayout('grid')}
            aria-label="Grid gallery view"
          >
            <Grid size={15} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {/* Posts Display */}
      {displayedPosts.length === 0 ? (
        <div className="card" style={{ padding: 36, textAlign: 'center', color: 'var(--text-muted)' }}>
          {activeTab === 'saved'
            ? 'No saved posts yet.'
            : activeTab === 'shared'
              ? isOwnProfile
                ? 'You have not shared any posts yet. Tap Share on any post to repost it here.'
                : 'No shared posts yet.'
              : 'No posts published yet.'}
        </div>
      ) : viewLayout === 'grid' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
            gap: 12,
          }}
        >
          {displayedPosts.map((post) => {
            const thumb = post.media?.[0] || post.sharedFrom?.media?.[0];
            const fallbackCaption = post.caption || post.sharedFrom?.caption || 'Shared post';
            return (
              <Link
                key={post._id}
                to={`/posts/${post._id}`}
                className="card"
                style={{
                  height: 220,
                  overflow: 'hidden',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: thumb ? 0 : 16,
                  background: 'var(--bg-elevated)',
                }}
              >
                {post.sharedFrom && (
                  <span className="grid-shared-badge" title="Shared post">
                    <Repeat2 size={12} strokeWidth={2.3} />
                    <span>Shared</span>
                  </span>
                )}
                {thumb ? (
                  thumb.type === 'video' ? (
                    <video
                      src={resolveMediaUrl(thumb.url)}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <img
                      src={resolveMediaUrl(thumb.url)}
                      alt="Post thumbnail"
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
                    {fallbackCaption.slice(0, 120)}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      ) : (
        displayedPosts.map((post) => (
          <PostCard
            key={post._id}
            post={post}
            onEdit={(p) => setEditingPost(p)}
            onDeleted={handlePostDeleted}
            onUpdated={handlePostUpdated}
            onSharedCreated={(newPost) => {
              if (isOwnProfile) {
                setSharedPosts((prev) => [newPost, ...prev]);
              }
            }}
          />
        ))
      )}

      {/* Edit Profile Modal */}
      {editModalOpen && (
        <div className="modal-backdrop" onClick={() => setEditModalOpen(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <h3 style={{ margin: 0 }}>Edit Profile</h3>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setEditModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Avatar & Cover Image Controls */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Avatar
                      user={{
                        ...profile,
                        avatar: removeAvatar
                          ? ''
                          : avatarPreview || profile.avatar,
                      }}
                      size={44}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>Profile Avatar</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {avatarFile
                          ? avatarFile.name
                          : removeAvatar
                            ? 'Will be removed'
                            : profile.avatar
                              ? 'Custom photo set'
                              : 'Using initials'}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', flex: 1 }}>
                      <Camera size={14} strokeWidth={2.2} />
                      <span>{avatarFile || (profile.avatar && !removeAvatar) ? 'Change' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setAvatarFile(file);
                          if (file) setRemoveAvatar(false);
                        }}
                      />
                    </label>
                    {(avatarFile || (profile.avatar && !removeAvatar)) && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          setAvatarFile(null);
                          setRemoveAvatar(true);
                        }}
                        aria-label="Delete avatar in form"
                      >
                        <Trash2 size={14} strokeWidth={2.2} />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div
                      style={{
                        width: 64,
                        height: 44,
                        borderRadius: 10,
                        flexShrink: 0,
                        border: '1px solid var(--border-subtle)',
                        background: removeCoverImage
                          ? 'var(--accent-gradient)'
                          : coverPreview
                            ? `url(${coverPreview}) center/cover no-repeat`
                            : profile.coverImage
                              ? `url(${resolveMediaUrl(profile.coverImage)}) center/cover no-repeat`
                              : 'var(--accent-gradient)',
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>Cover Image</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {coverFile
                          ? coverFile.name
                          : removeCoverImage
                            ? 'Will be removed'
                            : profile.coverImage
                              ? 'Custom cover set'
                              : 'Default gradient'}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', flex: 1 }}>
                      <Camera size={14} strokeWidth={2.2} />
                      <span>{coverFile || (profile.coverImage && !removeCoverImage) ? 'Change' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;
                          setCoverFile(file);
                          if (file) setRemoveCoverImage(false);
                        }}
                      />
                    </label>
                    {(coverFile || (profile.coverImage && !removeCoverImage)) && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          setCoverFile(null);
                          setRemoveCoverImage(true);
                        }}
                        aria-label="Delete cover image in form"
                      >
                        <Trash2 size={14} strokeWidth={2.2} />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="input-label">Full Name</label>
                <input
                  type="text"
                  className="input-field"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm((p) => ({ ...p, fullName: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="input-label">Username</label>
                <input
                  type="text"
                  className="input-field"
                  value={editForm.username}
                  onChange={(e) => setEditForm((p) => ({ ...p, username: e.target.value }))}
                  required
                />
              </div>
              <div>
                <label className="input-label">Bio</label>
                <textarea
                  rows={3}
                  className="textarea-field"
                  value={editForm.bio}
                  onChange={(e) => setEditForm((p) => ({ ...p, bio: e.target.value }))}
                  maxLength={260}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="input-label">Location</label>
                  <input
                    type="text"
                    className="input-field"
                    value={editForm.location}
                    onChange={(e) => setEditForm((p) => ({ ...p, location: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="input-label">Website</label>
                  <input
                    type="text"
                    className="input-field"
                    placeholder="https://..."
                    value={editForm.website}
                    onChange={(e) => setEditForm((p) => ({ ...p, website: e.target.value }))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Followers / Following Modal */}
      {connectionsModal && (
        <div className="modal-backdrop" onClick={() => setConnectionsModal(null)}>
          <div className="modal-panel" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <h3 style={{ margin: 0 }}>{connectionsModal.title}</h3>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConnectionsModal(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {connectionsModal.users.length === 0 ? (
                <p style={{ margin: 0, textAlign: 'center', color: 'var(--text-muted)' }}>
                  No users to show yet.
                </p>
              ) : (
                connectionsModal.users.map((person) => (
                  <Link
                    key={person._id}
                    to={`/profile/${person.username}`}
                    onClick={() => setConnectionsModal(null)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: 8,
                      borderRadius: 12,
                    }}
                  >
                    <Avatar user={person} size={40} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{person.fullName}</div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        @{person.username}
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        {editingPost && (
          <PostModal
            isOpen={Boolean(editingPost)}
            postToEdit={editingPost}
            onClose={() => setEditingPost(null)}
            onSaved={handlePostUpdated}
          />
        )}
      </Suspense>
    </div>
  );
}
