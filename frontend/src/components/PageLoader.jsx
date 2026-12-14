export default function PageLoader() {
  return (
    <div style={{ maxWidth: 660, margin: '0 auto', padding: '8px 0' }} aria-busy="true">
      <div className="card" style={{ padding: 20, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div className="skeleton" style={{ width: 42, height: 42, borderRadius: '50%' }} />
          <div style={{ flex: 1 }}>
            <div className="skeleton" style={{ width: '34%', height: 14, marginBottom: 8 }} />
            <div className="skeleton" style={{ width: '20%', height: 11 }} />
          </div>
        </div>
        <div className="skeleton" style={{ width: '88%', height: 14, marginBottom: 8 }} />
        <div className="skeleton" style={{ width: '62%', height: 14, marginBottom: 16 }} />
        <div className="skeleton" style={{ width: '100%', height: 220, borderRadius: 14 }} />
      </div>
    </div>
  );
}
