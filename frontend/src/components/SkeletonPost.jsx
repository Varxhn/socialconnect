export default function SkeletonPost() {
  return (
    <div className="card" style={{ padding: 20, marginBottom: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <div className="skeleton" style={{ width: 42, height: 42, borderRadius: '50%' }} />
        <div style={{ flex: 1 }}>
          <div className="skeleton" style={{ width: '36%', height: 14, marginBottom: 8 }} />
          <div className="skeleton" style={{ width: '22%', height: 11 }} />
        </div>
      </div>
      <div className="skeleton" style={{ width: '92%', height: 14, marginBottom: 8 }} />
      <div className="skeleton" style={{ width: '68%', height: 14, marginBottom: 16 }} />
      <div className="skeleton" style={{ width: '100%', height: 260, borderRadius: 16 }} />
    </div>
  );
}
