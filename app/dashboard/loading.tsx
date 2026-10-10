// ─── Dashboard Loading Skeleton ─────────────────────────
// Shown instantly while dashboard data is fetching (Next.js Suspense boundary)

export default function DashboardLoading() {
  return (
    <>
      <style>{`
        @keyframes skeleton-pulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.7; }
        }
        .skel {
          background: var(--bg-hover, rgba(255,255,255,0.06));
          animation: skeleton-pulse 1.5s ease-in-out infinite;
          border-radius: 8px;
        }
      `}</style>

      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        {/* Header skeleton */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div>
            <div className="skel" style={{ width: 200, height: 28, marginBottom: 8 }} />
            <div className="skel" style={{ width: 300, height: 16, borderRadius: 6 }} />
          </div>
          <div className="skel" style={{ width: 120, height: 38 }} />
        </div>

        {/* Stat cards skeleton */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
            gap: 16,
          }}
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="glass-card"
              style={{
                padding: 20,
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div className="skel" style={{ width: 100, height: 14, borderRadius: 4 }} />
                <div className="skel" style={{ width: 32, height: 32 }} />
              </div>
              <div className="skel" style={{ width: 120, height: 32, borderRadius: 6 }} />
              <div className="skel" style={{ width: 80, height: 12, borderRadius: 4 }} />
            </div>
          ))}
        </div>

        {/* Chart + sidebar skeleton */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr min(340px, 100%)",
            gap: 20,
          }}
        >
          <div className="glass-card" style={{ padding: 24, minHeight: 300 }}>
            <div className="skel" style={{ width: 160, height: 20, borderRadius: 6, marginBottom: 24 }} />
            <div className="skel" style={{ width: "100%", height: 200 }} />
          </div>
          <div className="glass-card" style={{ padding: 24 }}>
            <div className="skel" style={{ width: 140, height: 20, borderRadius: 6, marginBottom: 20 }} />
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 16,
                }}
              >
                <div className="skel" style={{ width: 40, height: 40, borderRadius: "50%" }} />
                <div style={{ flex: 1 }}>
                  <div className="skel" style={{ width: "80%", height: 14, borderRadius: 4, marginBottom: 6 }} />
                  <div className="skel" style={{ width: "50%", height: 12, borderRadius: 4 }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
