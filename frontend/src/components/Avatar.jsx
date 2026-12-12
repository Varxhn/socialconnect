import { resolveMediaUrl } from '../services/api';

function getInitials(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'SC'
  );
}

export default function Avatar({
  user,
  size = 42,
  showOnline = false,
  isOnline = false,
  ring = false,
}) {
  const src = user?.avatar ? resolveMediaUrl(user.avatar) : '';
  const inner = src ? (
    <img
      src={src}
      alt={user?.fullName || user?.username || 'User avatar'}
      className="avatar"
      style={{ width: size, height: size }}
    />
  ) : (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(12, Math.round(size * 0.36)),
      }}
      aria-label={user?.fullName || 'User avatar'}
    >
      {getInitials(user?.fullName || user?.username)}
    </div>
  );

  return (
    <div style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      {ring ? <div className="avatar-ring">{inner}</div> : inner}
      {showOnline && isOnline && <span className="online-dot" title="Online" />}
    </div>
  );
}
