// ─── 404 — Page Not Found ───────────────────────────────

import Link from "next/link";

export default function NotFound() {
  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        padding: 24,
      }}
    >
      <div style={{ textAlign: "center", maxWidth: 480 }}>
        {/* Giant gradient 404 */}
        <div
          style={{
            fontSize: 120,
            fontWeight: 800,
            lineHeight: 1,
            background:
              "linear-gradient(135deg, var(--primary-400, #818cf8), var(--accent-400, #c084fc))",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            marginBottom: 16,
          }}
        >
          404
        </div>

        <h1
          style={{
            fontSize: 24,
            fontWeight: 700,
            color: "var(--text-primary, #e4e7ec)",
            marginBottom: 12,
          }}
        >
          Page not found
        </h1>
        <p
          style={{
            fontSize: 15,
            color: "var(--text-muted, #9ca3af)",
            lineHeight: 1.6,
            marginBottom: 32,
          }}
        >
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
          <Link
            href="/dashboard"
            className="btn btn-primary"
            style={{ fontSize: 14, padding: "12px 24px" }}
          >
            Go to Dashboard
          </Link>
          <Link
            href="/"
            className="btn btn-ghost"
            style={{ fontSize: 14, padding: "12px 24px" }}
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
