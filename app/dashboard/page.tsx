"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import {
  TrendingUpIcon, EyeIcon, HeartIcon, ShareIcon,
  ArrowUpIcon, ArrowDownIcon, ThreadsIcon, InstagramIcon,
  YoutubeIcon, LinkedInIcon, FacebookIcon, PlusIcon,
  CalendarIcon, SparklesIcon, ChartIcon,
} from "@/components/icons";
import { analyticsRange, filterSeries } from "@/lib/analytics-range";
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
  const normalized = data.length === 1 ? [data[0]!, data[0]!] : data;
  const max = Math.max(...normalized);
  const min = Math.min(...normalized);
  const range = max - min || 1;
  const w = 200;
  const h = 48;
  const points = normalized
    .map((v, i) => `${(i / (normalized.length - 1)) * w},${h - ((v - min) / range) * h}`)
    .join(" ");
  const fillPoints = `0,${h} ${points} ${w},${h}`;

  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: "block", maxWidth: "100%" }}>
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
  reachGrowth: number;
  impressionsGrowth: number;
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

// ─── Demo Data ──────────────────────────────────────────

const DEMO_STATS: DashboardStats = {
  totalFollowers: 12450,
  totalEngagement: 4.8,
  totalReach: 45200,
  totalImpressions: 89300,
  followerGrowth: 12.5,
  engagementGrowth: 2.1,
  reachGrowth: 8.4,
  impressionsGrowth: 14.2,
  accountCount: 3,
  postCount: 42,
  scheduledCount: 5,
};

const DEMO_ACCOUNTS: SocialAccount[] = [
  { id: 'demo1', platform: 'INSTAGRAM', username: 'creatacial.app', displayName: 'Creatacial', avatarUrl: '', isActive: true, postCount: 24 },
  { id: 'demo2', platform: 'THREADS', username: 'creatacial', displayName: 'Creatacial', avatarUrl: '', isActive: true, postCount: 15 },
  { id: 'demo3', platform: 'LINKEDIN', username: 'creatacial-inc', displayName: 'Creatacial Inc.', avatarUrl: '', isActive: true, postCount: 3 },
];

const DEMO_POSTS: Post[] = [
  { id: 'p1', content: 'Excited to announce our new AI-powered analytics feature! 🚀 #Launch #AI #Analytics', status: 'PUBLISHED', scheduledAt: '', publishedAt: new Date().toISOString(), createdAt: new Date().toISOString(), platforms: [{ id: 'pp1', platform: 'LINKEDIN', username: 'creatacial-inc', status: 'PUBLISHED' }, { id: 'pp2', platform: 'THREADS', username: 'creatacial', status: 'PUBLISHED' }] },
  { id: 'p2', content: 'Behind the scenes: how we built the new dashboard in 48 hours. 💻✨', status: 'SCHEDULED', scheduledAt: new Date(Date.now() + 86400000).toISOString(), publishedAt: '', createdAt: new Date().toISOString(), platforms: [{ id: 'pp3', platform: 'INSTAGRAM', username: 'creatacial.app', status: 'SCHEDULED' }] },
];

const DEMO_TIMESERIES: TimeSeriesPoint[] = [
  { date: '2023-10-01', value: 11000 },
  { date: '2023-10-05', value: 11200 },
  { date: '2023-10-10', value: 11500 },
  { date: '2023-10-15', value: 11900 },
  { date: '2023-10-20', value: 12100 },
  { date: '2023-10-25', value: 12450 },
];

// ─── Page ───────────────────────────────────────────────

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [monthSeries, setMonthSeries] = useState<TimeSeriesPoint[]>([]);
  const [quarterSeries, setQuarterSeries] = useState<TimeSeriesPoint[] | null>(null);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [loading, setLoading] = useState(true);
  const [seriesError, setSeriesError] = useState("");
  const [error, setError] = useState("");
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Fetch dashboard overview and initial 30d series in a single GraphQL roundtrip
  useEffect(() => {
    const controller = new AbortController();

    async function fetchData() {
      try {
        const data = await gql<{
          dashboardStats: DashboardStats;
          socialAccounts: SocialAccount[];
          posts: Post[];
          followerTimeSeries: TimeSeriesPoint[];
        }>(
          `query GetDashboardData {
            dashboardStats {
              totalFollowers
              totalEngagement
              totalReach
              totalImpressions
              followerGrowth
              engagementGrowth
              reachGrowth
              impressionsGrowth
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
            followerTimeSeries(days: 30) {
              date
              value
            }
          }`,
          undefined,
          { signal: controller.signal }
        );

        if (controller.signal.aborted) return;

        if (!data.socialAccounts || data.socialAccounts.length === 0) {
          setStats(DEMO_STATS);
          setAccounts(DEMO_ACCOUNTS);
          setPosts(DEMO_POSTS);
          setIsDemoMode(true);
        } else {
          setStats(data.dashboardStats);
          setAccounts(data.socialAccounts);
          setPosts(data.posts);
          setMonthSeries(data.followerTimeSeries);
          setIsDemoMode(false);
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setError(err.message || "Failed to load dashboard data");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void fetchData();
    return () => controller.abort();
  }, []);

  // The initial response covers both shorter ranges. Fetch 90 days only on demand.
  const fetchingTimeSeries = !isDemoMode && days === 90 && quarterSeries === null;
  useEffect(() => {
    if (!fetchingTimeSeries) return;
    const controller = new AbortController();
    void gql<{ followerTimeSeries: TimeSeriesPoint[] }>(
      `query GetQuarterSeries { followerTimeSeries(days: 90) { date value } }`,
      undefined,
      { signal: controller.signal }
    ).then((data) => {
      if (!controller.signal.aborted) setQuarterSeries(data.followerTimeSeries);
    }).catch(() => {
      if (!controller.signal.aborted) {
        setDays(30);
        setSeriesError("Couldn’t load 90 days. Showing 30 days instead.");
      }
    });
    return () => controller.abort();
  }, [fetchingTimeSeries]);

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
    { label: "Total Reach", value: stats?.totalReach.toLocaleString() ?? "0", change: `${(stats?.reachGrowth ?? 0).toFixed(1)}%`, up: (stats?.reachGrowth ?? 0) >= 0, icon: <EyeIcon size={18} /> },
    { label: "Total Impressions", value: stats?.totalImpressions.toLocaleString() ?? "0", change: `${(stats?.impressionsGrowth ?? 0).toFixed(1)}%`, up: (stats?.impressionsGrowth ?? 0) >= 0, icon: <ShareIcon size={18} /> },
  ];

  // Prepare growth chart dataset (normalize single point to avoid division by zero)
  const timeSeries = isDemoMode
    ? (days === 7 ? DEMO_TIMESERIES.slice(-2) : DEMO_TIMESERIES)
    : filterSeries(quarterSeries ?? monthSeries, analyticsRange(days).start);
  const rawSeries = timeSeries.length > 0 ? timeSeries.map((t) => t.value) : [0, 0];
  const timeSeriesValues = rawSeries.length === 1 ? [rawSeries[0]!, rawSeries[0]!] : rawSeries;
  const maxVal = Math.max(...timeSeriesValues) || 1;
  const minVal = Math.min(...timeSeriesValues);
  const range = maxVal - minVal || 1;
  const chartPoints = timeSeriesValues
    .map((v, i) => `${(i / (timeSeriesValues.length - 1)) * 600},${180 - ((v - minVal) / range) * 160}`)
    .join(" ");

  return (
    <div>
      {/* Header */}
      <div className="animate-fade-in" style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Dashboard</h1>
        <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
          Welcome back! Here&apos;s your social performance overview.
        </p>

        {isDemoMode && (
          <div style={{ marginTop: 16, padding: "12px 16px", borderRadius: "var(--radius-md)", background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.22)", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: "1 1 220px" }}>
              <span style={{ color: "var(--primary-400)", display: "flex", flexShrink: 0 }}>
                <SparklesIcon size={20} />
              </span>
              <span style={{ fontSize: 13, color: "var(--text-primary)" }}>You are viewing demo data. Connect a social account to see your real metrics!</span>
            </div>
            <Link href="/dashboard/accounts" className="btn btn-primary btn-sm" style={{ padding: "6px 12px", fontSize: 12 }}>Connect Account</Link>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="animate-fade-in-up stagger-1" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 24 }}>
        {quickActions.map((a) => (
          <Link key={a.label} href={a.href} className="glass-card" style={{
            padding: "10px 18px", display: "flex", alignItems: "center", gap: 8,
            textDecoration: "none", color: "var(--text-primary)", fontSize: 13, fontWeight: 500,
          }}>
            <span style={{ color: a.color }}>{a.icon}</span>
            {a.label}
          </Link>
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
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 10px" }}>
              <span className="font-mono-stat" style={{ fontSize: "clamp(20px, 4vw, 26px)", fontWeight: 700, color: "var(--text-primary)" }}>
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
                {fetchingTimeSeries ? "Loading 90 days…" : `Last ${days} days across all platforms`}
                {seriesError && <span role="alert" style={{ display: "block", color: "var(--error)" }}>{seriesError}</span>}
              </p>
            </div>
            <div className="dashboard-chart-actions">
              {([7, 30, 90] as const).map((p) => (
                <button
                  key={p}
                  aria-pressed={days === p}
                  onClick={() => {
                    setSeriesError("");
                    setDays(p);
                  }}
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
                points={`0,200 ${chartPoints} 600,200`}
                fill="url(#chartGrad)"
              />
              {/* Chart line */}
              <polyline
                points={chartPoints}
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
            <Link href="/dashboard/accounts" className="btn btn-ghost btn-sm" style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>
              <PlusIcon size={14} /> Add
            </Link>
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
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{meta.name}</div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{acc.username}</div>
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
          <Link href="/dashboard/compose" className="btn btn-ghost btn-sm" style={{ fontSize: 12 }}>View All</Link>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(260px, 100%), 1fr))", gap: 16 }}>
          {posts.length === 0 ? (
            <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: 32, color: "var(--text-muted)", fontSize: 13, background: "var(--bg-surface)", borderRadius: "var(--radius-md)", border: "1px dashed var(--border)" }}>
              No posts found. Create your first post!
            </div>
          ) : (
            posts.map((post) => (
              <div key={post.id} className="glass-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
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
                  <span className={`badge ${post.status === "PUBLISHED" ? "badge-success" :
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
                  <Link href={`/dashboard/compose?edit=${post.id}`} style={{ color: "var(--text-secondary)", fontWeight: 500, textDecoration: "none" }}>
                    {post.status === "PUBLISHED" ? "View Details" : "Edit Post"} →
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
