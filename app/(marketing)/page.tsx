"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Logo } from "@/components/logo";

export default function LandingPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [previewTab, setPreviewTab] = useState("Overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const tokenExists =
      Boolean(localStorage.getItem("session_token")) ||
      document.cookie.includes("better-auth.session_token=") ||
      document.cookie.includes("session_token=");
    const id = requestAnimationFrame(() => setIsAuthenticated(tokenExists));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div className="lp">
      {/* ── Nav ──────────────────────────────────────── */}
      <header className="lp-nav">
        <div className="lp-nav-inner">
          <Link href="/" className="lp-wordmark">
            <Logo size={48} />
            Creatacial
          </Link>

          <nav className="lp-nav-links">
            <Link href="#publish">Publish</Link>
            <Link href="#analyze">Analyze</Link>
            <Link href="#schedule">Schedule</Link>
            <Link href="/docs">Docs</Link>
          </nav>

          <div className="lp-nav-right">
            <button
              type="button"
              className="lp-mobile-toggle"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              <span />
              <span />
              <span />
            </button>

            {isAuthenticated ? (
              <>
                <Link href="/dashboard" className="lp-btn lp-btn-fill">Dashboard</Link>
                <button
                  onClick={() => {
                    localStorage.removeItem("session_token");
                    localStorage.removeItem("cached_user_profile");
                    document.cookie = "session_token=; path=/; max-age=0; SameSite=Lax";
                    document.cookie = "better-auth.session_token=; path=/; max-age=0; SameSite=Lax";
                    setIsAuthenticated(false);
                    window.location.reload();
                  }}
                  className="lp-btn"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="lp-btn">Log in</Link>
                <Link href="/register" className="lp-btn lp-btn-fill">Get started — it&apos;s free</Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile overlay menu (rendered outside .lp-nav so backdrop-filter never clips fixed positioning) */}
      <div className={`lp-mobile-menu ${mobileMenuOpen ? "lp-mobile-open" : ""}`}>
        <Link href="#publish" onClick={() => setMobileMenuOpen(false)}>Publish</Link>
        <Link href="#analyze" onClick={() => setMobileMenuOpen(false)}>Analyze</Link>
        <Link href="#schedule" onClick={() => setMobileMenuOpen(false)}>Schedule</Link>
        <Link href="/docs" onClick={() => setMobileMenuOpen(false)}>Docs</Link>
        {isAuthenticated ? (
          <>
            <Link href="/dashboard" className="lp-mobile-cta" onClick={() => setMobileMenuOpen(false)}>Dashboard</Link>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem("session_token");
                localStorage.removeItem("cached_user_profile");
                document.cookie = "session_token=; path=/; max-age=0; SameSite=Lax";
                document.cookie = "better-auth.session_token=; path=/; max-age=0; SameSite=Lax";
                setIsAuthenticated(false);
                setMobileMenuOpen(false);
                window.location.reload();
              }}
              style={{
                marginTop: 8,
                padding: 14,
                border: "1px solid #e5e5e5",
                background: "#fff",
                color: "#dc2626",
                borderRadius: 10,
                fontSize: 15,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link href="/login" onClick={() => setMobileMenuOpen(false)}>Log in</Link>
            <Link href="/register" className="lp-mobile-cta" onClick={() => setMobileMenuOpen(false)}>
              Get started — it&apos;s free
            </Link>
          </>
        )}
      </div>

      {/* ── Hero ─────────────────────────────────────── */}
      <section className="lp-hero">
        <h1>
          Grow your audience,<br />
          not your workload.
        </h1>
        <p>
          Plan, publish, and measure across every social channel — from one place.
          Built for creators and small teams who want results without the complexity.
        </p>
        <div className="lp-hero-cta">
          <Link href="/register" className="lp-btn lp-btn-fill lp-btn-lg">
            Get started for free
          </Link>
          <span className="lp-hero-note">No credit card required</span>
        </div>
      </section>

      {/* ── Product preview ──────────────────────────── */}
      <section className="lp-preview">
        <div className="lp-preview-window">
          <div className="lp-preview-bar">
            <span style={{ backgroundColor: "#ff5f56" }} />
            <span style={{ backgroundColor: "#ffbd2e" }} />
            <span style={{ backgroundColor: "#27c93f" }} />
          </div>
          <div className="lp-preview-body">
            <div className="lp-preview-sidebar">
              {["Overview", "Analytics", "Compose", "Calendar", "Accounts"].map((tab) => (
                <button
                  type="button"
                  key={tab}
                  className={`lp-ps-item ${previewTab === tab ? "lp-ps-active" : ""}`}
                  onClick={() => setPreviewTab(tab)}
                >
                  <span>{tab}</span>
                </button>
              ))}
            </div>
            <div className="lp-preview-main">
              <div className="lp-pm-topbar">
                <span className="lp-pm-title">{previewTab === "Overview" ? "Dashboard" : previewTab}</span>
                <span className="lp-pm-btn">+ New Post</span>
              </div>
              
              {(previewTab === "Overview" || previewTab === "Analytics") && (
                <>
                  <div className="lp-pm-stats">
                    <div className="lp-pm-stat">
                      <span className="lp-pm-stat-val">12.4K</span>
                      <span className="lp-pm-stat-lbl">Followers</span>
                      <span className="lp-pm-stat-chg lp-pm-up">+8.2%</span>
                    </div>
                    <div className="lp-pm-stat">
                      <span className="lp-pm-stat-val">3,847</span>
                      <span className="lp-pm-stat-lbl">Engagements</span>
                      <span className="lp-pm-stat-chg lp-pm-up">+12.1%</span>
                    </div>
                    <div className="lp-pm-stat">
                      <span className="lp-pm-stat-val">89.2K</span>
                      <span className="lp-pm-stat-lbl">Impressions</span>
                      <span className="lp-pm-stat-chg lp-pm-up">+5.4%</span>
                    </div>
                    <div className="lp-pm-stat">
                      <span className="lp-pm-stat-val">4.6%</span>
                      <span className="lp-pm-stat-lbl">Eng. Rate</span>
                      <span className="lp-pm-stat-chg lp-pm-down">-0.3%</span>
                    </div>
                  </div>
                  <div className="lp-pm-chart-area">
                    <div className="lp-pm-chart-header">
                      <span>Engagement over time</span>
                      <span className="lp-pm-chart-period">Last 30 days</span>
                    </div>
                    <div className="lp-pm-chart-visual">
                      {[35, 42, 38, 55, 48, 62, 58, 70, 65, 78, 72, 85].map((h, i) => (
                        <div key={i} className="lp-pm-chart-bar" style={{ height: `${h}%` }} />
                      ))}
                    </div>
                  </div>
                </>
              )}

              {previewTab === "Compose" && (
                <div className="lp-pm-compose">
                  <div className="lp-pm-compose-textarea">
                    <span className="lp-pm-placeholder">What's on your mind?</span>
                  </div>
                  <div className="lp-pm-compose-actions">
                    <div className="lp-pm-compose-icons">
                      <span className="lp-icon-mock" />
                      <span className="lp-icon-mock" />
                    </div>
                    <span className="lp-pm-btn">Post Now</span>
                  </div>
                </div>
              )}

              {previewTab === "Calendar" && (
                <div className="lp-pm-calendar">
                  <div className="lp-pm-cal-header">
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => <span key={d}>{d}</span>)}
                  </div>
                  <div className="lp-pm-cal-grid">
                    {Array.from({length: 14}).map((_, i) => (
                      <div key={i} className="lp-pm-cal-day">
                        <span className="lp-pm-cal-date">{i + 1}</span>
                        {i % 3 === 0 && <div className="lp-pm-cal-event" />}
                        {i === 5 && <div className="lp-pm-cal-event lp-pm-cal-event-alt" />}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {previewTab === "Accounts" && (
                <div className="lp-pm-accounts">
                  {["Instagram", "Threads", "LinkedIn"].map((acc) => (
                    <div key={acc} className="lp-pm-account">
                      <div className="lp-pm-acc-info">
                        <div className="lp-pm-acc-avatar" />
                        <span className="lp-pm-acc-name">@{acc.toLowerCase().replace(/[^a-z]/g, '')}_user</span>
                      </div>
                      <span className="lp-pm-acc-status">Connected</span>
                    </div>
                  ))}
                  <div className="lp-pm-account lp-pm-acc-add">
                    <span>+ Connect New Account</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Channels ─────────────────────────────────── */}
      <section className="lp-channels">
        <p>Works with the platforms you already use</p>
        <div className="lp-channel-list">
          {["Instagram", "Threads", "YouTube", "LinkedIn", "Facebook"].map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
      </section>

      {/* ── Feature sections ─────────────────────────── */}
      <section id="publish" className="lp-feature">
        <div className="lp-feature-text">
          <h2>Publish</h2>
          <p className="lp-feature-headline">
            Write once, share everywhere.
          </p>
          <p className="lp-feature-body">
            Compose a single post and tailor it for each platform automatically.
            Preview exactly how it&apos;ll look on Instagram, Threads, LinkedIn, and more
            before it goes live.
          </p>
          <Link href="/register" className="lp-feature-link">
            Start publishing →
          </Link>
        </div>
      </section>

      <section id="analyze" className="lp-feature lp-feature-alt">
        <div className="lp-feature-text">
          <h2>Analyze</h2>
          <p className="lp-feature-headline">
            See what&apos;s working. Skip what&apos;s not.
          </p>
          <p className="lp-feature-body">
            Unified analytics across every connected account. Track engagement,
            reach, and follower growth without switching between apps or
            exporting spreadsheets.
          </p>
          <Link href="/register" className="lp-feature-link">
            See your analytics →
          </Link>
        </div>
      </section>

      <section id="schedule" className="lp-feature">
        <div className="lp-feature-text">
          <h2>Schedule</h2>
          <p className="lp-feature-headline">
            Plan weeks ahead in minutes.
          </p>
          <p className="lp-feature-body">
            Drag and drop posts onto a visual calendar. Set optimal posting
            times based on your audience data, and batch your content so
            you can focus on what you do best — creating.
          </p>
          <Link href="/register" className="lp-feature-link">
            Try the scheduler →
          </Link>
        </div>
      </section>

      {/* ── Numbers ──────────────────────────────────── */}
      <section className="lp-numbers">
        <div className="lp-numbers-row">
          <div>
            <strong>10M+</strong>
            <span>posts managed</span>
          </div>
          <div>
            <strong>50K+</strong>
            <span>creators</span>
          </div>
          <div>
            <strong>99.9%</strong>
            <span>uptime</span>
          </div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────── */}
      <section className="lp-cta">
        <h2>Ready to simplify your social media?</h2>
        <p>
          Join thousands of creators and small teams who publish smarter with
          Creatacial. Free to start, no credit card needed.
        </p>
        <Link href="/register" className="lp-btn lp-btn-fill lp-btn-lg">
          Get started for free
        </Link>
      </section>

      {/* ── Footer ───────────────────────────────────── */}
      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <div className="lp-footer-left">
            <Link href="/" className="lp-wordmark">
              <Logo size={44} />
              Creatacial
            </Link>
            <p>© {new Date().getFullYear()} Creatacial</p>
          </div>
          <div className="lp-footer-links">
            <Link href="#publish">Features</Link>
            <Link href="/register">Get Started</Link>
            <Link href="/docs">Docs</Link>
            <Link href="/docs#workspaces">Plans</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
