"use client";

import { useState, useEffect } from "react";
import {
  ChartIcon, TrendingUpIcon, EyeIcon, HeartIcon,
  ArrowUpIcon, ArrowDownIcon, ThreadsIcon, InstagramIcon,
  YoutubeIcon, LinkedInIcon, FacebookIcon, UsersIcon,
} from "@/components/icons";
import { gql } from "@/lib/graphql-client";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar,
} from "recharts";

// ─── Types ───────────────────────────────────────────────

interface SocialAccount {
  id: string;
  platform: string;
  username: string;
  displayName: string;
  postCount: number;
}

interface TimeSeriesPoint {
  date: string;
  value: number;
}

interface AccountAnalytics {
  accountId: string;
  followers: number;
  following: number;
  totalPosts: number;
  engagement: number;
  reach: number;
  impressions: number;
  clicks: number;
  shares: number;
  followerGrowth: number;
  engagementGrowth: number;
  reachGrowth: number;
  impressionsGrowth: number;
  postCount: number;
  timeSeries: TimeSeriesPoint[];
  recentPosts: { id: string; content: string; publishedAt: string | null; likes: number; comments: number; shares: number; reach: number; impressions: number; }[];
}

// ─── Platform Meta ───────────────────────────────────────

const platformMeta: Record<string, { icon: React.ReactNode; color: string; gradient: string; bg: string; name: string }> = {
  THREADS:   { icon: <ThreadsIcon size={20} />,   color: "#000",     gradient: "linear-gradient(135deg,#000,#444)",       bg: "rgba(0,0,0,0.07)",        name: "Threads" },
  INSTAGRAM: { icon: <InstagramIcon size={20} />, color: "#E4405F",  gradient: "linear-gradient(135deg,#f09433,#e6683c,#dc2743,#cc2366,#bc1888)", bg: "rgba(228,64,95,0.08)",  name: "Instagram" },
  YOUTUBE:   { icon: <YoutubeIcon size={20} />,   color: "#FF0000",  gradient: "linear-gradient(135deg,#FF0000,#c00)",     bg: "rgba(255,0,0,0.08)",      name: "YouTube" },
  LINKEDIN:  { icon: <LinkedInIcon size={20} />,  color: "#0A66C2",  gradient: "linear-gradient(135deg,#0A66C2,#0047a0)", bg: "rgba(10,102,194,0.08)",   name: "LinkedIn" },
  FACEBOOK:  { icon: <FacebookIcon size={20} />,  color: "#1877F2",  gradient: "linear-gradient(135deg,#1877F2,#0a5ad4)", bg: "rgba(24,119,242,0.08)",   name: "Facebook" },
};

// ─── Stat Card Component ─────────────────────────────────

function StatCard({ label, value, change, up, icon }: {
  label: string; value: string; change: string; up: boolean; icon: React.ReactNode;
}) {
  return (
    <div className="stat-card" style={{ padding: "16px 18px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
        <span style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.04em" }}>{label}</span>
        <span style={{ opacity: 0.4, marginTop: 1 }}>{icon}</span>
      </div>
      <div style={{ fontSize: 26, fontWeight: 700, fontVariantNumeric: "tabular-nums", lineHeight: 1, marginBottom: 8 }}>{value}</div>
      <span
        className={`badge ${up ? "badge-success" : "badge-error"}`}
        style={{ fontSize: 10, display: "inline-flex", alignItems: "center", gap: 2 }}
      >
        {up ? <ArrowUpIcon size={9} /> : <ArrowDownIcon size={9} />} {change} vs last week
      </span>
    </div>
  );
}

// ─── Account Panel ───────────────────────────────────────

function AccountPanel({ account, accentColor }: {
  account: SocialAccount; accentColor: string;
}) {
  const [analytics, setAnalytics] = useState<AccountAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [range, setRange] = useState<7 | 14 | 30>(30);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchAccountStats() {
      try {
        const data = await gql<{ accountAnalytics: AccountAnalytics | null }>(`
          query GetAccountAnalytics($accountId: String!, $days: Int) {
            accountAnalytics(accountId: $accountId, days: $days) {
              accountId followers following totalPosts
              engagement reach impressions clicks shares
              followerGrowth engagementGrowth reachGrowth impressionsGrowth postCount
              timeSeries { date value }
              recentPosts { id content publishedAt likes comments shares reach impressions }
            }
          }
        `, { accountId: account.id, days: range }, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setAnalytics(data.accountAnalytics);
          setLoadError("");
        }
      } catch (err: any) {
        if (err?.name !== "AbortError" && !controller.signal.aborted) {
          setAnalytics(null);
          setLoadError(err?.message || "Failed to load account analytics");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void fetchAccountStats();
    return () => controller.abort();
  }, [account.id, range]);

  const handleRangeChange = (nextRange: 7 | 14 | 30) => {
    if (nextRange !== range) {
      setLoading(true);
      setRange(nextRange);
    }
  };

  const fmt = (n: number) => n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K` : String(n);

  let chartData = analytics?.timeSeries
    ? analytics.timeSeries.map(pt => ({
        ...pt,
        date: new Date(pt.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      }))
    : [];

  if (analytics?.timeSeries?.length === 1) {
    const prevDate = new Date(analytics.timeSeries[0].date);
    prevDate.setDate(prevDate.getDate() - 1);
    chartData = [
      { ...chartData[0], date: prevDate.toLocaleDateString(undefined, { month: "short", day: "numeric" }) },
      chartData[0],
    ];
  }

  const postEngagement = analytics?.recentPosts?.reduce(
    (acc, p) => ({
      likes: acc.likes + p.likes,
      comments: acc.comments + p.comments,
      shares: acc.shares + p.shares,
    }),
    { likes: 0, comments: 0, shares: 0 }
  );

  const engagementBar = analytics ? [
    { label: "Likes", value: postEngagement?.likes ?? 0 },
    { label: "Comments", value: postEngagement?.comments ?? 0 },
    { label: "Shares", value: (postEngagement?.shares || 0) + analytics.shares },
    { label: "Clicks", value: analytics.clicks },
  ] : [];

  const kpis = analytics ? [
    { label: "Followers",   value: fmt(analytics.followers),         change: `${Math.abs(analytics.followerGrowth).toFixed(1)}%`,   up: analytics.followerGrowth >= 0,  icon: <UsersIcon size={15} /> },
    { label: "Engagement",  value: `${analytics.engagement.toFixed(2)}%`, change: `${Math.abs(analytics.engagementGrowth).toFixed(1)}%`, up: analytics.engagementGrowth >= 0, icon: <HeartIcon size={15} /> },
    { label: "Reach",       value: fmt(analytics.reach),             change: `${Math.abs(analytics.reachGrowth).toFixed(1)}%`, up: analytics.reachGrowth >= 0, icon: <EyeIcon size={15} /> },
    { label: "Impressions", value: fmt(analytics.impressions),       change: `${Math.abs(analytics.impressionsGrowth).toFixed(1)}%`, up: analytics.impressionsGrowth >= 0, icon: <TrendingUpIcon size={15} /> },
  ] : [];

  return (
    <div>
      {/* Range selector */}
      <div style={{ display: "flex", gap: 6, marginBottom: 22 }}>
        {([7, 14, 30] as const).map(d => (
          <button
            key={d}
            onClick={() => handleRangeChange(d)}
            className="btn btn-ghost btn-sm"
            style={{
              fontSize: 12, fontWeight: range === d ? 700 : 500,
              background: range === d ? `${accentColor}18` : "transparent",
              color: range === d ? accentColor : "var(--text-secondary)",
              border: range === d ? `1px solid ${accentColor}40` : "1px solid var(--border)",
            }}
          >
            {d}d
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 340, color: "var(--text-muted)", fontSize: 14 }}>
          Loading analytics…
        </div>
      ) : loadError ? (
        <div className="glass-card" style={{ padding: 40, textAlign: "center", color: "var(--error)", fontSize: 14 }}>
          {loadError}
        </div>
      ) : !analytics ? (
        <div className="glass-card" style={{ padding: 40, textAlign: "center", color: "var(--text-muted)", fontSize: 14 }}>
          No analytics data yet. Sync your account to collect data.
        </div>
      ) : (
        <>
          {/* KPI cards */}
          <div className="animate-fade-in-up stagger-1" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 12, marginBottom: 20 }}>
            {kpis.map(k => (
              <StatCard key={k.label} {...k} />
            ))}
          </div>

          {/* Charts row */}
          <div className="animate-fade-in-up stagger-2" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14, marginBottom: 16 }}>
            {/* Follower growth chart */}
            <div className="card">
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 18, color: "var(--text-secondary)" }}>Follower Growth</div>
              <div style={{ height: 200 }}>
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 4, right: 6, left: -22, bottom: 0 }}>
                      <defs>
                        <linearGradient id={`grad_${account.id}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={accentColor} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={accentColor} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" stroke="var(--text-tertiary)" fontSize={10} tickLine={false} axisLine={false} dy={8} />
                      <YAxis stroke="var(--text-tertiary)" fontSize={10} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", fontSize: 11, color: "var(--text-primary)" }}
                      />
                      <Area type="monotone" dataKey="value" stroke={accentColor} strokeWidth={2.5} fill={`url(#grad_${account.id})`} fillOpacity={1} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-muted)", fontSize: 13 }}>
                    No follower history yet
                  </div>
                )}
              </div>
            </div>

            {/* Engagement breakdown bar chart */}
            <div className="card">
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 18, color: "var(--text-secondary)" }}>Engagement Breakdown</div>
              <div style={{ height: 200 }}>
                {engagementBar.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={engagementBar} margin={{ top: 4, right: 6, left: -22, bottom: 0 }}>
                      <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" stroke="var(--text-tertiary)" fontSize={10} tickLine={false} axisLine={false} />
                      <YAxis stroke="var(--text-tertiary)" fontSize={10} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", fontSize: 11, color: "var(--text-primary)" }}
                      />
                      <Bar dataKey="value" fill={accentColor} radius={[4, 4, 0, 0]} opacity={0.85} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-muted)", fontSize: 13 }}>
                    No engagement data
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Summary metrics row */}
          <div className="animate-fade-in-up stagger-3" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 10 }}>
            {[
              { label: "Following",   value: fmt(analytics.following) },
              { label: "Posts Made",  value: fmt(analytics.postCount) },
              { label: "Total Shares", value: fmt(analytics.shares) },
              { label: "Link Clicks", value: fmt(analytics.clicks) },
            ].map(m => (
              <div key={m.label} className="glass-card" style={{ padding: "12px 14px" }}>
                <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>{m.label}</div>
                <div style={{ fontSize: 20, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{m.value}</div>
              </div>
            ))}
          </div>

          {/* Recent Posts Section */}
          {analytics.recentPosts && analytics.recentPosts.length > 0 && (
            <div className="card animate-fade-in-up stagger-4" style={{ marginTop: 24 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, color: "var(--text-secondary)" }}>Recent Posts Performance</div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-muted)", fontSize: 11, textTransform: "uppercase" }}>
                      <th style={{ padding: "12px 8px", fontWeight: 600, width: "40%" }}>Post Content</th>
                      <th style={{ padding: "12px 8px", fontWeight: 600 }}>Date</th>
                      <th style={{ padding: "12px 8px", fontWeight: 600, textAlign: "right" }}>Likes</th>
                      <th style={{ padding: "12px 8px", fontWeight: 600, textAlign: "right" }}>Comments</th>
                      <th style={{ padding: "12px 8px", fontWeight: 600, textAlign: "right" }}>Reach</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.recentPosts.map((post) => (
                      <tr key={post.id} style={{ borderBottom: "1px solid var(--border)", fontSize: 13, color: "var(--text-primary)", transition: "background 0.2s" }} onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-subtle)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                        <td style={{ padding: "12px 8px" }}>
                          <div style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.4 }}>
                            {post.content}
                          </div>
                        </td>
                        <td style={{ padding: "12px 8px", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                          {post.publishedAt ? new Date(post.publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Unpublished"}
                        </td>
                        <td style={{ padding: "12px 8px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{post.likes.toLocaleString()}</td>
                        <td style={{ padding: "12px 8px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{post.comments.toLocaleString()}</td>
                        <td style={{ padding: "12px 8px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{post.reach.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────

export default function AnalyticsPage() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [selectedId, setSelectedId] = useState<string>("__overview__");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [overviewStats, setOverviewStats] = useState<{ totalFollowers: number; totalEngagement: number; totalReach: number; followerGrowth: number; engagementGrowth: number; reachGrowth: number; impressionsGrowth: number } | null>(null);
  const [overviewSeries, setOverviewSeries] = useState<TimeSeriesPoint[]>([]);

  useEffect(() => {
    async function load() {
      try {
        const data = await gql<{
          dashboardStats: { totalFollowers: number; totalEngagement: number; totalReach: number; followerGrowth: number; engagementGrowth: number; reachGrowth: number; impressionsGrowth: number };
          socialAccounts: SocialAccount[];
          followerTimeSeries: TimeSeriesPoint[];
        }>(`
          query GetAnalyticsOverview {
            dashboardStats {
              totalFollowers totalEngagement totalReach followerGrowth engagementGrowth reachGrowth impressionsGrowth
            }
            socialAccounts { id platform username displayName postCount }
            followerTimeSeries(days: 30) { date value }
          }
        `);
        setOverviewStats(data.dashboardStats);
        setAccounts(data.socialAccounts);
        setOverviewSeries(data.followerTimeSeries);
      } catch (err: any) {
        setError(err.message || "Failed to load analytics");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  let overviewChartData = overviewSeries.map(pt => ({
    ...pt,
    date: new Date(pt.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
  }));

  if (overviewSeries.length === 1) {
    const prevDate = new Date(overviewSeries[0].date);
    prevDate.setDate(prevDate.getDate() - 1);
    overviewChartData = [
      { ...overviewChartData[0], date: prevDate.toLocaleDateString(undefined, { month: "short", day: "numeric" }) },
      overviewChartData[0],
    ];
  }

  const selectedAccount = accounts.find(a => a.id === selectedId);
  const meta = selectedAccount ? (platformMeta[selectedAccount.platform] || { icon: <UsersIcon size={20} />, color: "var(--primary-400)", gradient: "var(--primary-400)", bg: "var(--bg-subtle)", name: selectedAccount.platform }) : null;

  return (
    <div>
      {/* Header */}
      <div className="animate-fade-in" style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>
          <ChartIcon size={24} /> Analytics
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
          Performance insights per social account.
        </p>
      </div>

      {error && (
        <div style={{ padding: 14, borderRadius: "var(--radius-md)", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--error)", marginBottom: 24 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 400, color: "var(--text-secondary)", fontSize: 15 }}>
          Loading analytics…
        </div>
      ) : (
        <>
          {/* Account Tabs */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 24 }}>
            {/* Overview tab */}
            <button
              onClick={() => setSelectedId("__overview__")}
              style={{
                display: "flex", alignItems: "center", gap: 8, padding: "8px 16px",
                borderRadius: "var(--radius-full)", border: "1px solid",
                borderColor: selectedId === "__overview__" ? "var(--primary-400)" : "var(--border)",
                background: selectedId === "__overview__" ? "rgba(var(--primary-rgb),0.1)" : "var(--bg-card)",
                color: selectedId === "__overview__" ? "var(--primary-400)" : "var(--text-secondary)",
                fontWeight: selectedId === "__overview__" ? 700 : 500, fontSize: 13,
                cursor: "pointer", transition: "all 0.18s",
              }}
            >
              <ChartIcon size={14} /> Overview
            </button>

            {accounts.map(acc => {
              const m = platformMeta[acc.platform];
              const isActive = selectedId === acc.id;
              return (
                <button
                  key={acc.id}
                  onClick={() => setSelectedId(acc.id)}
                  style={{
                    display: "flex", alignItems: "center", gap: 8, padding: "8px 16px",
                    borderRadius: "var(--radius-full)", border: "1px solid",
                    borderColor: isActive ? m?.color || "var(--border)" : "var(--border)",
                    background: isActive ? `${m?.color || "var(--primary-400)"}16` : "var(--bg-card)",
                    color: isActive ? m?.color || "var(--text-primary)" : "var(--text-secondary)",
                    fontWeight: isActive ? 700 : 500, fontSize: 13,
                    cursor: "pointer", transition: "all 0.18s",
                  }}
                >
                  <span style={{ color: m?.color || "inherit", lineHeight: 0 }}>{m?.icon}</span>
                  @{acc.username}
                </button>
              );
            })}

            {accounts.length === 0 && (
              <span style={{ fontSize: 13, color: "var(--text-muted)", alignSelf: "center" }}>No accounts connected.</span>
            )}
          </div>

          {/* ── Overview Panel ── */}
          {selectedId === "__overview__" && (
            <div>
              {/* Summary cards */}
              <div className="animate-fade-in-up stagger-1" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12, marginBottom: 22 }}>
                {overviewStats && [
                  { label: "Total Followers",  value: overviewStats.totalFollowers.toLocaleString(), change: `${Math.abs(overviewStats.followerGrowth).toFixed(1)}%`,   up: overviewStats.followerGrowth >= 0,  icon: <TrendingUpIcon size={15} /> },
                  { label: "Avg Engagement",   value: `${overviewStats.totalEngagement.toFixed(1)}%`, change: `${Math.abs(overviewStats.engagementGrowth).toFixed(1)}%`, up: overviewStats.engagementGrowth >= 0, icon: <HeartIcon size={15} /> },
                  { label: "Total Reach",      value: overviewStats.totalReach.toLocaleString(),      change: `${Math.abs(overviewStats.reachGrowth).toFixed(1)}%`, up: overviewStats.reachGrowth >= 0, icon: <EyeIcon size={15} /> },
                  { label: "Accounts",         value: String(accounts.length), change: "+0%", up: true, icon: <UsersIcon size={15} /> },
                ].map(k => <StatCard key={k.label} {...k} />)}
              </div>

              {/* Combined follower chart */}
              <div className="card animate-fade-in-up stagger-2" style={{ marginBottom: 16 }}>
                <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 20, color: "var(--text-secondary)" }}>Combined Follower Growth (30d)</h3>
                <div style={{ height: 240 }}>
                  {overviewChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={overviewChartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="overviewGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--primary-400)" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="var(--primary-400)" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="date" stroke="var(--text-tertiary)" fontSize={11} tickLine={false} axisLine={false} dy={10} />
                        <YAxis stroke="var(--text-tertiary)" fontSize={11} tickLine={false} axisLine={false} dx={-5} />
                        <Tooltip contentStyle={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", fontSize: 12, color: "var(--text-primary)" }} />
                        <Area type="monotone" dataKey="value" stroke="var(--primary-400)" strokeWidth={2.5} fillOpacity={1} fill="url(#overviewGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-muted)", fontSize: 13 }}>
                      No follower history yet. Sync your accounts to view growth over time.
                    </div>
                  )}
                </div>
              </div>

              {/* Platform breakdown list */}
              <div className="card animate-fade-in-up stagger-3">
                <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16, color: "var(--text-secondary)" }}>Platform Breakdown</h3>
                {accounts.length === 0 ? (
                  <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>No accounts connected yet.</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
                    {accounts.map((acc, idx) => {
                      const m = platformMeta[acc.platform] || { icon: null, color: "#000", bg: "rgba(0,0,0,0.06)", name: acc.platform };
                      return (
                        <div
                          key={acc.id}
                          onClick={() => setSelectedId(acc.id)}
                          style={{
                            display: "flex", alignItems: "center", gap: 14, padding: "12px 2px",
                            borderBottom: idx < accounts.length - 1 ? "1px solid var(--border)" : "none",
                            cursor: "pointer",
                          }}
                        >
                          <div style={{ width: 36, height: 36, borderRadius: 8, background: m.bg, display: "flex", alignItems: "center", justifyContent: "center", color: m.color }}>
                            {m.icon}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 500 }}>{m.name}</div>
                            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>@{acc.username}</div>
                          </div>
                          <div style={{ textAlign: "right" }}>
                            <div style={{ fontSize: 12, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{acc.postCount} posts</div>
                            <div style={{ fontSize: 10, color: "var(--text-muted)" }}>Click for details →</div>
                          </div>
                          <span className="badge badge-success" style={{ fontSize: 9 }}>Connected</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Per-Account Panel ── */}
          {selectedId !== "__overview__" && selectedAccount && meta && (
            <div>
              {/* Account header */}
              <div className="glass-card animate-fade-in" style={{ padding: "16px 20px", marginBottom: 20, display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{
                  width: 46, height: 46, borderRadius: 12, display: "flex", alignItems: "center",
                  justifyContent: "center", color: "#fff", background: meta.gradient, flexShrink: 0,
                }}>
                  {meta.icon}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>{meta.name}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>@{selectedAccount.username}</div>
                </div>
                <span className="badge badge-success" style={{ fontSize: 10 }}>Connected</span>
              </div>

              <AccountPanel account={selectedAccount} accentColor={meta.color} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
