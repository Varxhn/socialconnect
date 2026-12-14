import { lazy, Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Compass,
  Repeat2,
  Bell,
  BellRing,
  MessageCircle,
  User,
  PlusSquare,
  Sun,
  Moon,
  LogOut,
  Sparkles,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSocket } from '../context/SocketContext';
import Avatar from '../components/Avatar';
import RightSidebar from '../components/RightSidebar';
import {
  prefetchRoute,
  prefetchRouteChunk,
  routeImporters,
  scheduleIdlePrefetch,
} from '../utils/prefetch';

const PostModal = lazy(routeImporters.postModal);
const CommandPalette = lazy(routeImporters.commandPalette);

export default function MainLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const socketCtx = useSocket();
  const location = useLocation();
  const navigate = useNavigate();

  const [composerOpen, setComposerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [createdPostSignal, setCreatedPostSignal] = useState(null);

  useEffect(() => {
    return scheduleIdlePrefetch();
  }, []);

  const isMessagesPage = location.pathname.startsWith('/messages');
  const unreadNotifs = socketCtx?.unreadNotifications || 0;
  const unreadMsgs = socketCtx?.unreadMessages || 0;
  const browserNotifPermission = socketCtx?.browserNotifPermission || 'unsupported';
  const requestBrowserNotifPermission = socketCtx?.requestBrowserNotifPermission;

  useEffect(() => {
    const onCustomNav = (e) => {
      if (typeof e.detail === 'string' && e.detail.startsWith('/')) {
        navigate(e.detail);
      }
    };
    window.addEventListener('sc:navigate', onCustomNav);
    return () => window.removeEventListener('sc:navigate', onCustomNav);
  }, [navigate]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/explore', label: 'Explore', icon: Compass },
    { to: '/shared', label: 'Shared', icon: Repeat2 },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadNotifs },
    { to: '/messages', label: 'Messages', icon: MessageCircle, badge: unreadMsgs },
    { to: `/profile/${user?.username}`, label: 'Profile', icon: User },
  ];

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="mobile-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="brand-logo" style={{ width: 32, height: 32, borderRadius: 10 }}>
            <Sparkles size={17} strokeWidth={2.2} />
          </div>
          <span style={{ fontWeight: 800, fontFamily: 'Plus Jakarta Sans, sans-serif' }}>
            SocialConnect
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <NavLink
            to="/notifications"
            className="icon-btn"
            style={{ position: 'relative' }}
            aria-label="Notifications"
          >
            <Bell size={18} strokeWidth={2.15} />
            {unreadNotifs > 0 && (
              <span className="icon-badge-dot">{unreadNotifs > 9 ? '9+' : unreadNotifs}</span>
            )}
          </NavLink>
          <NavLink
            to="/messages"
            className="icon-btn"
            style={{ position: 'relative' }}
            aria-label="Messages"
          >
            <MessageCircle size={18} strokeWidth={2.15} />
            {unreadMsgs > 0 && (
              <span className="icon-badge-dot">{unreadMsgs > 9 ? '9+' : unreadMsgs}</span>
            )}
          </NavLink>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setComposerOpen(true)}
            aria-label="Create post"
          >
            <PlusSquare size={18} strokeWidth={2.15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={18} strokeWidth={2.15} /> : <Moon size={18} strokeWidth={2.15} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={handleLogout}
            aria-label="Logout"
          >
            <LogOut size={18} strokeWidth={2.15} />
          </button>
        </div>
      </header>

      <div
        className="app-shell"
        style={
          isMessagesPage
            ? { gridTemplateColumns: '256px minmax(0, 1fr)' }
            : undefined
        }
      >
        {/* Left Navigation Rail */}
        <aside className="left-rail">
          <div>
            <div className="brand-mark">
              <div className="brand-logo">
                <Sparkles size={20} />
              </div>
              <span className="brand-title">SocialConnect</span>
            </div>

            <nav className="nav-list" aria-label="Primary navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onMouseEnter={() => prefetchRoute(item.to, user?.username)}
                    onFocus={() => prefetchRoute(item.to, user?.username)}
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <span className="nav-icon-wrap">
                      <Icon size={18} strokeWidth={2.15} />
                    </span>
                    <span className="nav-label">{item.label}</span>
                    {item.badge > 0 && (
                      <span className="nav-badge">{item.badge > 99 ? '99+' : item.badge}</span>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 18, padding: '12px 16px' }}
              onMouseEnter={() => prefetchRouteChunk('postModal')}
              onFocus={() => prefetchRouteChunk('postModal')}
              onClick={() => setComposerOpen(true)}
            >
              <PlusSquare size={19} />
              <span className="create-btn-label">Create Post</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              type="button"
              className="nav-item"
              onMouseEnter={() => prefetchRouteChunk('commandPalette')}
              onClick={() => setPaletteOpen(true)}
            >
              <span className="nav-icon-wrap">
                <Search size={17} strokeWidth={2.15} />
              </span>
              <span className="nav-label">Quick Jump</span>
              <span
                className="nav-label"
                style={{
                  marginLeft: 'auto',
                  fontSize: '0.72rem',
                  padding: '2px 6px',
                  borderRadius: 6,
                  border: '1px solid var(--border-strong)',
                  color: 'var(--text-muted)',
                }}
              >
                Ctrl+K
              </span>
            </button>

            <button type="button" className="nav-item" onClick={toggleTheme}>
              <span className="nav-icon-wrap">
                {theme === 'dark' ? (
                  <Sun size={17} strokeWidth={2.15} />
                ) : (
                  <Moon size={17} strokeWidth={2.15} />
                )}
              </span>
              <span className="nav-label">
                {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              </span>
            </button>

            {browserNotifPermission === 'default' && (
              <button
                type="button"
                className="nav-item"
                onClick={() => requestBrowserNotifPermission?.()}
                title="Enable desktop popup notifications"
              >
                <span
                  className="nav-icon-wrap"
                  style={{
                    background: 'var(--accent-soft)',
                    borderColor: 'rgba(124, 92, 255, 0.28)',
                    color: 'var(--accent)',
                  }}
                >
                  <BellRing size={17} strokeWidth={2.15} />
                </span>
                <span className="nav-label">Enable Alerts</span>
              </button>
            )}

            <div
              className="card"
              style={{
                padding: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                borderRadius: 16,
              }}
            >
              <NavLink
                to={`/profile/${user?.username}`}
                style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}
              >
                <Avatar user={user} size={36} />
                <div className="rail-user-meta" style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '0.86rem',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {user?.fullName}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    @{user?.username}
                  </div>
                </div>
              </NavLink>
              <button
                type="button"
                className="icon-btn"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={16} strokeWidth={2.15} />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Column */}
        <main className="main-column">
          <Outlet context={{ openComposer: () => setComposerOpen(true), createdPostSignal }} />
        </main>

        {/* Right Discovery Rail */}
        {!isMessagesPage && <RightSidebar />}
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="mobile-bottombar" aria-label="Mobile navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onTouchStart={() => prefetchRoute(item.to, user?.username)}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              style={{ width: 'auto', padding: 4 }}
              aria-label={item.label}
            >
              <span className="nav-icon-wrap" style={{ width: 34, height: 34, borderRadius: 10 }}>
                <Icon size={18} strokeWidth={2.15} />
              </span>
              {item.badge > 0 && (
                <span className="nav-badge" style={{ top: 2, right: 2 }}>
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <Suspense fallback={null}>
        {composerOpen && (
          <PostModal
            isOpen={composerOpen}
            onClose={() => setComposerOpen(false)}
            onSaved={(newPost) => setCreatedPostSignal({ post: newPost, ts: Date.now() })}
          />
        )}

        <CommandPalette
          isOpen={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onOpenComposer={(action) => {
            if (action === '__OPEN_PALETTE__') setPaletteOpen(true);
            else setComposerOpen(true);
          }}
        />
      </Suspense>
    </>
  );
}
