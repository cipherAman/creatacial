"use client";

import { useState, useEffect } from "react";
import {
  TrendingUpIcon, EyeIcon, HeartIcon, ShareIcon,
  ArrowUpIcon, ArrowDownIcon, ThreadsIcon, InstagramIcon,
  YoutubeIcon, LinkedInIcon, FacebookIcon, PlusIcon,
  CalendarIcon, SparklesIcon, ChartIcon,
} from "@/components/icons";
import { gql } from "@/lib/graphql-client";

// ─── Platform Metadata Mapping ──────────────────────────

const platformMetadata: Record<string, { icon: any; color: string; bg: string; name: string }> = {
  THREADS: { icon: <ThreadsIcon size={20} />, color: "#000", bg: "rgba(0,0,0,0.06)", name: "Threads" },
  INSTAGRAM: { icon: <InstagramIcon size={20} />, color: "#E4405F", bg: "rgba(228,64,95,0.08)", name: "Instagram" },
  YOUTUBE: { icon: <YoutubeIcon size={20} />, color: "#FF0000", bg: "rgba(255,0,0,0.08)", name: "YouTube" },
  LINKEDIN: { icon: <LinkedInIcon size={20} />, color: "#0A66C2", bg: "rgba(10,102,194,0.08)", name: "LinkedIn" },
  FACEBOOK: { icon: <FacebookIcon size={20} />, color: "#1877F2", bg: "rgba(24,119,242,0.08)", name: "Facebook" },
};

const quickActions = [
  { icon: <PlusIcon size={18} />, label: "New Post", href: "/dashboard/compose", color: "var(--primary-500)" },
  { icon: <CalendarIcon size={18} />, label: "Schedule", href: "/dashboard/calendar", color: "var(--accent-500)" },
  { icon: <SparklesIcon size={18} />, label: "AI Generate", href: "/dashboard/ai", color: "var(--violet-500)" },
  { icon: <ChartIcon size={18} />, label: "Analytics", href: "/dashboard/analytics", color: "var(--success)" },
];

// ─── Mini Chart Component ───────────────────────────────

function SparklineChart({ data, color = "var(--primary-400)" }: { data: number[]; color?: string }) {
  if (!data || data.length === 0) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const w = 200;
  const h = 48;
  const points = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`).join(" ");
  const fillPoints = `0,${h} ${points} ${w},${h}`;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block" }}>
      <defs>
        <linearGradient id={`grad-${color.replace(/[^a-z0-9]/g, "")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={fillPoints} fill={`url(#grad-${color.replace(/[^a-z0-9]/g, "")})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// ─── Interfaces ─────────────────────────────────────────

interface DashboardStats {
  totalFollowers: number;
  totalEngagement: number;
  totalReach: number;
  totalImpressions: number;
  followerGrowth: number;
  engagementGrowth: number;
  accountCount: number;
  postCount: number;
  scheduledCount: number;
}

interface SocialAccount {
  id: string;
  platform: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  isActive: boolean;
  postCount: number;
}

interface PostPlatformEntry {
  id: string;
  platform: string;
  username: string;
  status: string;
}

interface Post {
  id: string;
  content: string;
  status: string;
  scheduledAt: string;
  publishedAt: string;
  createdAt: string;
  platforms: PostPlatformEntry[];
}

interface TimeSeriesPoint {
  date: string;
  value: number;
}

// ─── Page ───────────────────────────────────────────────

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [timeSeries, setTimeSeries] = useState<TimeSeriesPoint[]>([]);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [loading, setLoading] = useState(true);
  const [fetchingTimeSeries, setFetchingTimeSeries] = useState(false);
  const [error, setError] = useState("");
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);

  // Fetch static dashboard data on mount
  useEffect(() => {
    async function fetchData() {
      try {
        const data = await gql<{
          dashboardStats: DashboardStats;
          socialAccounts: SocialAccount[];
          posts: Post[];
        }>(`
          query GetDashboardData {
            dashboardStats {
              totalFollowers
              totalEngagement
              totalReach
              totalImpressions
              followerGrowth
              engagementGrowth
              accountCount
              postCount
              scheduledCount
            }
            socialAccounts {
              id
              platform
              username
              displayName
              avatarUrl
              isActive
              postCount
            }
            posts(limit: 5) {
              id
              content
              status
              scheduledAt
              publishedAt
              createdAt
              platforms {
                id
                platform
                username
                status
              }
            }
          }
        `);

        setStats(data.dashboardStats);
        setAccounts(data.socialAccounts);
        setPosts(data.posts);
      } catch (err: any) {
        setError(err.message || "Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  // Fetch dynamic time series data on interval change
  useEffect(() => {
    async function fetchTimeSeries() {
      setFetchingTimeSeries(true);
      try {
        const data = await gql<{ followerTimeSeries: TimeSeriesPoint[] }>(`
          query GetTimeSeries($days: Int!) {
            followerTimeSeries(days: $days) {
              date
              value
            }
          }
        `, { days });
        setTimeSeries(data.followerTimeSeries);
      } catch (err) {
        console.error("Failed to load time series data", err);
      } finally {
        setFetchingTimeSeries(false);
      }
    }

    setTimeout(() => {
      fetchTimeSeries();
    }, 0);
  }, [days]);

  if (loading) {
    return (
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", minHeight: 400 }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 15 }}>Loading dashboard metrics...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 24, borderRadius: "var(--radius-lg)", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--error)", margin: "20px 0" }}>
        <h3 style={{ fontWeight: 600, marginBottom: 8 }}>Unable to load dashboard</h3>
        <p style={{ fontSize: 14 }}>{error}</p>
      </div>
    );
  }

  const statsCards = [
    { label: "Total Followers", value: stats?.totalFollowers.toLocaleString() ?? "0", change: `${(stats?.followerGrowth ?? 0).toFixed(1)}%`, up: (stats?.followerGrowth ?? 0) >= 0, icon: <TrendingUpIcon size={18} /> },
    { label: "Engagement Rate", value: `${(stats?.totalEngagement ?? 0).toFixed(1)}%`, change: `${(stats?.engagementGrowth ?? 0).toFixed(1)}%`, up: (stats?.engagementGrowth ?? 0) >= 0, icon: <HeartIcon size={18} /> },
    { label: "Total Reach", value: stats?.totalReach.toLocaleString() ?? "0", change: "+0%", up: true, icon: <EyeIcon size={18} /> },
    { label: "Total Impressions", value: stats?.totalImpressions.toLocaleString() ?? "0", change: "+0%", up: true, icon: <ShareIcon size={18} /> },
  ];

  // Prepare growth chart dataset
  const timeSeriesValues = timeSeries.length > 0 ? timeSeries.map((t) => t.value) : [100, 120, 115, 140, 138, 160];
  const maxVal = Math.max(...timeSeriesValues) || 1;
  const minVal = Math.min(...timeSeriesValues);
  const range = maxVal - minVal || 1;

  return (
    <div>
      {/* Header */}
      <div className="animate-fade-in" style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Dashboard</h1>
        <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
          Welcome back! Here&apos;s your social performance overview.
        </p>
      </div>

      {/* Quick Actions */}
      <div className="animate-fade-in-up stagger-1" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 24 }}>
        {quickActions.map((a) => (
          <a key={a.label} href={a.href} className="glass-card" style={{
            padding: "10px 18px", display: "flex", alignItems: "center", gap: 8,
            textDecoration: "none", color: "var(--text-primary)", fontSize: 13, fontWeight: 500,
          }}>
            <span style={{ color: a.color }}>{a.icon}</span>
            {a.label}
          </a>
        ))}
      </div>

      {/* Stats Cards */}
      <div className="animate-fade-in-up stagger-2 dashboard-stats-grid">
        {statsCards.map((stat) => (
          <div key={stat.label} className="stat-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
              <span style={{ fontSize: 13, color: "var(--text-secondary)", fontWeight: 450 }}>{stat.label}</span>
              <span style={{ color: "var(--text-muted)", opacity: 0.5 }}>{stat.icon}</span>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
              <span className="font-mono-stat" style={{ fontSize: 26, fontWeight: 700, color: "var(--text-primary)" }}>
                {stat.value}
              </span>
              <span className="badge" style={{
                background: stat.up ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)",
                color: stat.up ? "var(--success)" : "var(--error)",
                display: "flex", alignItems: "center", gap: 3,
              }}>
                {stat.up ? <ArrowUpIcon size={10} /> : <ArrowDownIcon size={10} />}
                {stat.change}
              </span>
            </div>
            <div style={{ marginTop: 12 }}>
              <SparklineChart data={timeSeriesValues} color={stat.up ? "var(--success)" : "var(--error)"} />
            </div>
          </div>
        ))}
      </div>

      {/* Two-column layout */}
      <div className="dashboard-split-layout">
        {/* Left: Follower Growth Chart */}
        <div className="card animate-fade-in-up stagger-3">
          <div className="dashboard-chart-header">
            <div>
              <h3 style={{ fontSize: 15, fontWeight: 600 }}>Follower Growth</h3>
              <p style={{ fontSize: 12, color: "var(--text-tertiary)", marginTop: 2 }}>
                Last {days} days across all platforms {fetchingTimeSeries && <span style={{ opacity: 0.5, marginLeft: 6 }}>(loading...)</span>}
              </p>
            </div>
            <div className="dashboard-chart-actions">
              {([7, 30, 90] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setDays(p)}
                  className={`btn btn-sm ${days === p ? "btn-primary" : "btn-ghost"}`}
                  style={{ fontSize: 11, padding: "4px 10px" }}
                >
                  {p}d
                </button>
              ))}
            </div>
          </div>

          {/* Chart area */}
          <div style={{ height: 200, position: "relative" }}>
            <svg width="100%" height="100%" viewBox="0 0 600 200" preserveAspectRatio="none">
              <defs>
                <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary-400)" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="var(--primary-400)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {/* Grid lines */}
              {[0, 50, 100, 150].map((y) => (
                <line key={y} x1="0" y1={y} x2="600" y2={y} stroke="var(--border)" strokeWidth="0.5" />
              ))}
              {/* Chart area fill */}
              <polygon
                points={`0,200 ${timeSeriesValues.map((v, i) => `${(i / (timeSeriesValues.length - 1)) * 600},${200 - ((v - minVal) / range) * 160 - 20}`).join(" ")} 600,200`}
                fill="url(#chartGrad)"
              />
              {/* Chart line */}
              <polyline
                points={timeSeriesValues.map((v, i) => `${(i / (timeSeriesValues.length - 1)) * 600},${200 - ((v - minVal) / range) * 160 - 20}`).join(" ")}
                fill="none" stroke="var(--primary-400)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
              />
              {/* Current point */}
              <circle cx="600" cy={200 - ((timeSeriesValues[timeSeriesValues.length - 1]! - minVal) / range) * 160 - 20} r="4" fill="var(--primary-400)" />
              <circle cx="600" cy={200 - ((timeSeriesValues[timeSeriesValues.length - 1]! - minVal) / range) * 160 - 20} r="8" fill="var(--primary-400)" opacity="0.2" />
            </svg>
          </div>
        </div>

        {/* Right: Connected Accounts */}
        <div className="card animate-fade-in-up stagger-4">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            <h3 style={{ fontSize: 15, fontWeight: 600 }}>Accounts</h3>
            <a href="/dashboard/accounts" className="btn btn-ghost btn-sm" style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>
              <PlusIcon size={14} /> Add
            </a>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {accounts.length === 0 ? (
              <div style={{ textAlign: "center", padding: 24, color: "var(--text-muted)", fontSize: 13 }}>
                No accounts connected yet.
              </div>
            ) : (
              accounts.map((acc) => {
                const meta = platformMetadata[acc.platform] || { icon: null, color: "#000", bg: "rgba(0,0,0,0.06)", name: acc.platform };
                return (
                  <div key={acc.id} className="glass-card" style={{
                    padding: "12px 14px", display: "flex", alignItems: "center", gap: 12,
                  }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: "var(--radius-md)",
                      background: meta.bg, display: "flex", alignItems: "center", justifyContent: "center",
                      color: meta.color,
                    }}>
                      {meta.icon}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{meta.name}</div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>@{acc.username}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className="font-mono-stat" style={{ fontSize: 13, fontWeight: 600 }}>{acc.postCount}</div>
                      <div style={{ fontSize: 10, color: "var(--text-muted)" }}>posts</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Recent Posts */}
      <div className="card animate-fade-in-up stagger-5" style={{ marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600 }}>Recent Posts</h3>
          <a href="/dashboard/compose" className="btn btn-ghost btn-sm" style={{ fontSize: 12 }}>View All</a>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
          {posts.length === 0 ? (
            <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: 32, color: "var(--text-muted)", fontSize: 13, background: "var(--bg-surface)", borderRadius: "var(--radius-md)", border: "1px dashed var(--border)" }}>
              No posts found. Create your first post!
            </div>
          ) : (
            posts.map((post) => (
              <div key={post.id} className="glass-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12, cursor: "pointer" }} onClick={() => setSelectedPost(post)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {post.platforms.length > 0 ? post.platforms.map((p) => {
                      const meta = platformMetadata[p.platform];
                      return meta ? (
                        <div key={p.id} style={{
                          display: "flex", alignItems: "center", justifyContent: "center",
                          width: 24, height: 24, borderRadius: "50%", background: meta.bg, color: meta.color
                        }} title={meta.name}>
                          {meta.icon}
                        </div>
                      ) : null;
                    }) : (
                      <span style={{ fontSize: 11, color: "var(--text-muted)" }}>Draft</span>
                    )}
                  </div>
                  <span className={`badge ${
                    post.status === "PUBLISHED" ? "badge-success" :
                    post.status === "SCHEDULED" ? "badge-warning" : "badge-primary"
                  }`}>
                    {post.status}
                  </span>
                </div>
                
                <p style={{ fontSize: 13, color: "var(--text-primary)", lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {post.content || <span style={{ color: "var(--text-muted)", fontStyle: "italic" }}>Empty content</span>}
                </p>
                
                <div style={{ marginTop: "auto", paddingTop: 12, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: "var(--text-muted)" }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <CalendarIcon size={12} />
                    {post.scheduledAt ? new Date(post.scheduledAt).toLocaleDateString() : new Date(post.createdAt).toLocaleDateString()}
                  </span>
                  <a href={`/dashboard/compose?edit=${post.id}`} onClick={e => e.stopPropagation()} style={{ color: "var(--text-secondary)", fontWeight: 500, textDecoration: "none" }}>
                    {post.status === "PUBLISHED" ? "View Details" : "Edit Post"} →
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Post Detail Modal */}
      {selectedPost && (
        <div style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)", padding: 24 }} onClick={() => setSelectedPost(null)}>
          <div className="animate-scale-in" style={{ background: "var(--bg-surface)", width: 600, maxWidth: "100%", borderRadius: "var(--radius-lg)", boxShadow: "0 20px 40px rgba(0,0,0,0.2)", overflow: "hidden", display: "flex", flexDirection: "column", maxHeight: "90vh" }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg-elevated)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <h2 style={{ fontSize: 18, fontWeight: 650 }}>Post Details</h2>
                <span className={`badge ${
                  selectedPost.status === "PUBLISHED" ? "badge-success" :
                  selectedPost.status === "SCHEDULED" ? "badge-warning" : "badge-primary"
                }`}>
                  {selectedPost.status}
                </span>
              </div>
              <button onClick={() => setSelectedPost(null)} className="btn btn-ghost" style={{ padding: 6 }}>
                ✕
              </button>
            </div>
            
            <div style={{ padding: 24, overflowY: "auto" }}>
              <div style={{ marginBottom: 24 }}>
                <h3 style={{ fontSize: 12, fontWeight: 650, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Content</h3>
                <div style={{ background: "var(--bg-hover)", padding: 16, borderRadius: "var(--radius-md)", fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                  {selectedPost.content || <span style={{ color: "var(--text-muted)", fontStyle: "italic" }}>No content provided.</span>}
                </div>
              </div>
              
              <div style={{ marginBottom: 24 }}>
                <h3 style={{ fontSize: 12, fontWeight: 650, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>Platforms</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {selectedPost.platforms.length === 0 ? (
                    <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No platforms selected.</div>
                  ) : (
                    selectedPost.platforms.map(p => {
                      const meta = platformMetadata[p.platform] || { name: p.platform, icon: null, color: "#666", bg: "#eee" };
                      return (
                        <div key={p.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <div style={{ width: 32, height: 32, borderRadius: "50%", background: meta.bg, color: meta.color, display: "flex", alignItems: "center", justifyContent: "center" }}>
                              {meta.icon}
                            </div>
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 600 }}>{meta.name}</div>
                              <div style={{ fontSize: 11, color: "var(--text-muted)" }}>@{p.username}</div>
                            </div>
                          </div>
                          <span className={`badge ${p.status === "PUBLISHED" ? "badge-success" : p.status === "FAILED" ? "badge-error" : "badge-warning"}`}>
                            {p.status}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
              
              <div style={{ display: "flex", gap: 24, fontSize: 13 }}>
                <div>
                  <div style={{ color: "var(--text-muted)", marginBottom: 4, fontSize: 11, textTransform: "uppercase", fontWeight: 600 }}>Created At</div>
                  <div>{new Date(selectedPost.createdAt).toLocaleString()}</div>
                </div>
                {selectedPost.scheduledAt && (
                  <div>
                    <div style={{ color: "var(--text-muted)", marginBottom: 4, fontSize: 11, textTransform: "uppercase", fontWeight: 600 }}>Scheduled For</div>
                    <div>{new Date(selectedPost.scheduledAt).toLocaleString()}</div>
                  </div>
                )}
              </div>
            </div>
            
            <div style={{ padding: "16px 24px", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "flex-end", gap: 12, background: "var(--bg-elevated)" }}>
              <button onClick={() => setSelectedPost(null)} className="btn btn-ghost">Close</button>
              <a href={`/dashboard/compose?edit=${selectedPost.id}`} className="btn btn-primary" style={{ textDecoration: "none" }}>
                {selectedPost.status === "PUBLISHED" ? "View Analytics" : "Edit Post"}
              </a>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
