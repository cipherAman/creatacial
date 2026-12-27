import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Log in to your Creatacial account to manage social media, schedule posts, and track analytics across all your channels.",
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-shell">
      {/* ── Mobile Top Nav Bar ── */}
      <nav className="auth-nav">
        <div className="auth-nav-inner">
          <Link href="/" className="auth-nav-brand">
            <Logo size={32} style={{ color: "currentColor", marginRight: 0, marginLeft: 0 }} />
            <span>Creatacial</span>
          </Link>
          <Link href="/" className="auth-nav-home" aria-label="Back to home">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </Link>
        </div>
      </nav>

      {/* Branding panel (desktop sidebar / mobile compact header) */}
      <div className="auth-brand">
        <div className="auth-brand-inner">
          <div className="auth-brand-logo">
            <Logo size={64} style={{ color: "#fff", marginRight: 0, marginLeft: 0 }} />
          </div>
          <h2 className="auth-brand-title">Creatacial</h2>
          <p className="auth-brand-tagline">
            Grow your audience,<br />not your workload.
          </p>

          <div className="auth-brand-stats">
            <div className="auth-brand-stat">
              <strong>50K+</strong>
              <span>Creators</span>
            </div>
            <div className="auth-brand-stat-divider" />
            <div className="auth-brand-stat">
              <strong>10M+</strong>
              <span>Posts managed</span>
            </div>
            <div className="auth-brand-stat-divider" />
            <div className="auth-brand-stat">
              <strong>99.9%</strong>
              <span>Uptime</span>
            </div>
          </div>
        </div>

        {/* Decorative floating shapes */}
        <div className="auth-brand-shape auth-brand-shape-1" />
        <div className="auth-brand-shape auth-brand-shape-2" />
        <div className="auth-brand-shape auth-brand-shape-3" />
      </div>

      {/* Form panel */}
      <div className="auth-form-panel">
        <div className="auth-form-container">
          {children}
        </div>
      </div>
    </div>
  );
}
