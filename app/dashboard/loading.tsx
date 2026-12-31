export default function DashboardLoading() {
  return (
    <div className="overview work-skeleton" role="status">
      <span className="sr-only">Loading dashboard…</span>
      <div className="overview-title">
        <i />
      </div>
      <div className="metric-strip">
        {[1, 2, 3, 4].map((key) => (
          <i key={key} />
        ))}
      </div>
      <div className="overview-grid">
        <i />
        <i />
      </div>
      <i />
    </div>
  );
}
