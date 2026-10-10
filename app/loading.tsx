// ─── Global Loading State ───────────────────────────────
// Shown by Next.js Suspense when navigating between top-level routes

export default function Loading() {
  return (
    <>
      <style>{`
        @keyframes loading-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>

      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 16,
          }}
        >
          <svg
            width="36"
            height="36"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{
              color: "var(--primary-500, #6366f1)",
              animation: "loading-spin 1s linear infinite",
            }}
          >
            <circle
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
              strokeDasharray="32"
              strokeDashoffset="12"
              strokeLinecap="round"
              opacity="0.25"
            />
            <path
              d="M12 2a10 10 0 0 1 10 10"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          <span
            style={{
              fontSize: 14,
              fontWeight: 500,
              color: "var(--text-muted, #9ca3af)",
              letterSpacing: "0.02em",
            }}
          >
            Loading...
          </span>
        </div>
      </div>
    </>
  );
}
