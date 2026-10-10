"use client";

// ─── Global Error Boundary ──────────────────────────────
// Last-resort catch-all — replaces the root layout on catastrophic errors.
// Must include <html> and <body> since the root layout is bypassed.

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Global Error]", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0B0E14",
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          color: "#e4e7ec",
        }}
      >
        <div
          style={{
            padding: "48px 56px",
            maxWidth: 520,
            textAlign: "center",
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: 16,
            backdropFilter: "blur(20px)",
          }}
        >
          {/* Warning triangle icon */}
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              background: "rgba(239, 68, 68, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 24px",
            }}
          >
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#ef4444"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>

          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 12 }}>
            Something went wrong
          </h1>
          <p
            style={{
              fontSize: 15,
              color: "#9ca3af",
              lineHeight: 1.6,
              marginBottom: 32,
            }}
          >
            An unexpected error occurred. Our team has been notified.
          </p>

          <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <button
              onClick={reset}
              style={{
                padding: "12px 28px",
                fontSize: 14,
                fontWeight: 600,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                cursor: "pointer",
              }}
            >
              Try Again
            </button>
            <button
              onClick={() => (window.location.href = "/")}
              style={{
                padding: "12px 28px",
                fontSize: 14,
                fontWeight: 600,
                background: "transparent",
                color: "#e4e7ec",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 10,
                cursor: "pointer",
              }}
            >
              Go Home
            </button>
          </div>

          {error.digest && (
            <p
              style={{
                marginTop: 24,
                fontSize: 11,
                color: "#6b7280",
                fontFamily: "monospace",
              }}
            >
              Error ID: {error.digest}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
