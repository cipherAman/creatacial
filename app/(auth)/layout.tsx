import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Log in to your Creatacial account to manage social media, schedule posts, and track analytics across all your channels.",
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-shell">
      {/* Branding panel */}
      <div className="auth-brand">
        <div className="auth-brand-inner">
          <div className="auth-brand-logo">
            <svg width="48" height="48" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="100" height="100" rx="22" fill="white" fillOpacity="0.15" />
              <path d="M30 65V35L50 25L70 35V65L50 75L30 65Z" stroke="white" strokeWidth="3" fill="none" />
              <path d="M50 25V75" stroke="white" strokeWidth="2" strokeDasharray="4 3" />
              <circle cx="50" cy="50" r="8" fill="white" fillOpacity="0.9" />
            </svg>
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
