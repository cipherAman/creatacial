"use client";

import { useState, useEffect } from "react";
import { ChartIcon, TrendingUpIcon, EyeIcon, HeartIcon, ArrowUpIcon, ArrowDownIcon, TwitterIcon, InstagramIcon, YoutubeIcon, LinkedInIcon, FacebookIcon } from "@/components/icons";
import { gql } from "@/lib/graphql-client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface DashboardStats {
  totalFollowers: number;
  totalEngagement: number;
  totalReach: number;
  totalImpressions: number;
  followerGrowth: number;
  engagementGrowth: number;
}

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

const platformMeta: Record<string, { icon: any; color: string; bg: string; name: string }> = {
  TWITTER: { icon: <TwitterIcon size={18} />, color: "#fff", bg: "rgba(255,255,255,0.06)", name: "X (Twitter)" },
  INSTAGRAM: { icon: <InstagramIcon size={18} />, color: "#E4405F", bg: "rgba(228,64,95,0.08)", name: "Instagram" },
  YOUTUBE: { icon: <YoutubeIcon size={18} />, color: "#FF0000", bg: "rgba(255,0,0,0.08)", name: "YouTube" },
  LINKEDIN: { icon: <LinkedInIcon size={18} />, color: "#0A66C2", bg: "rgba(10,102,194,0.08)", name: "LinkedIn" },
  FACEBOOK: { icon: <FacebookIcon size={18} />, color: "#1877F2", bg: "rgba(24,119,242,0.08)", name: "Facebook" },
};

export default function AnalyticsPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [timeSeries, setTimeSeries] = useState<TimeSeriesPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadAnalytics() {
      try {
        const data = await gql<{
          dashboardStats: DashboardStats;
          socialAccounts: SocialAccount[];
          followerTimeSeries: TimeSeriesPoint[];
        }>(`
          query GetAnalyticsData {
            dashboardStats {
              totalFollowers
              totalEngagement
              totalReach
              totalImpressions
              followerGrowth
              engagementGrowth
            }
            socialAccounts {
              id
              platform
              username
              displayName
              postCount
            }
            followerTimeSeries(days: 30) {
              date
              value
            }
          }
        `);
        setStats(data.dashboardStats);
        setAccounts(data.socialAccounts);
        setTimeSeries(data.followerTimeSeries);
      } catch (err: any) {
        setError(err.message || "Failed to load analytics data");
      } finally {
        setLoading(false);
      }
    }
    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", minHeight: 400 }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 15 }}>Loading analytics insights...</div>
      </div>
    );
  }

  // Format dataset
  const chartData = timeSeries.length > 0 ? timeSeries.map(pt => ({
    ...pt,
    date: new Date(pt.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })
  })) : [
    { date: "Jun 26", value: 120 },
    { date: "Jun 27", value: 140 },
    { date: "Jun 28", value: 135 },
    { date: "Jun 29", value: 160 },
    { date: "Jun 30", value: 158 },
    { date: "Jul 01", value: 180 },
    { date: "Jul 02", value: 195 },
  ];

  const cards = [
    {
      label: "Total Followers",
      value: stats?.totalFollowers.toLocaleString() ?? "0",
      icon: <TrendingUpIcon size={16} />,
      change: `${(stats?.followerGrowth ?? 0).toFixed(1)}%`,
      up: (stats?.followerGrowth ?? 0) >= 0,
    },
    {
      label: "Avg Engagement",
      value: `${(stats?.totalEngagement ?? 0).toFixed(1)}%`,
      icon: <HeartIcon size={16} />,
      change: `${(stats?.engagementGrowth ?? 0).toFixed(1)}%`,
      up: (stats?.engagementGrowth ?? 0) >= 0,
    },
    {
      label: "Total Reach",
      value: stats?.totalReach.toLocaleString() ?? "0",
      icon: <EyeIcon size={16} />,
      change: "+0%",
      up: true,
    },
  ];

  return (
    <div>
      <div className="animate-fade-in" style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>
          <ChartIcon size={24} /> Analytics
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
          Performance insights across all your connected platforms.
        </p>
      </div>

      {error && (
        <div style={{ padding: 14, borderRadius: "var(--radius-md)", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--error)", marginBottom: 24 }}>
          {error}
        </div>
      )}

      {/* Overview Cards */}
      <div className="animate-fade-in-up stagger-1" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 14, marginBottom: 24 }}>
        {cards.map((s) => (
          <div key={s.label} className="stat-card">
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{s.label}</span>
              <span style={{ opacity: 0.4 }}>{s.icon}</span>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <span className="font-mono-stat" style={{ fontSize: 24, fontWeight: 700 }}>{s.value}</span>
              <span className={`badge ${s.up ? "badge-success" : "badge-error"}`} style={{ fontSize: 10, display: "inline-flex", alignItems: "center", gap: 2 }}>
                {s.up ? <ArrowUpIcon size={9} /> : <ArrowDownIcon size={9} />} {s.change}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Engagement Growth Chart */}
      <div className="card animate-fade-in-up stagger-2" style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 20 }}>Follower Growth History</h3>
        <div style={{ height: 260, width: "100%", paddingBottom: 10 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="analyticsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary-400)" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="var(--primary-400)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis 
                dataKey="date" 
                stroke="var(--text-tertiary)" 
                fontSize={11}
                tickLine={false}
                axisLine={false}
                dy={10}
              />
              <YAxis 
                stroke="var(--text-tertiary)" 
                fontSize={11}
                tickLine={false}
                axisLine={false}
                dx={-5}
              />
              <Tooltip 
                contentStyle={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  boxShadow: "var(--shadow-lg)",
                  fontSize: 12,
                  color: "var(--text-primary)"
                }}
              />
              <Area 
                type="monotone" 
                dataKey="value" 
                stroke="var(--primary-400)" 
                strokeWidth={2.5}
                fillOpacity={1} 
                fill="url(#analyticsGrad)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Platform Breakdown */}
      <div className="card animate-fade-in-up stagger-3">
        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>Platform Breakdown</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {accounts.length === 0 ? (
            <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
              No platform accounts connected yet.
            </div>
          ) : (
            accounts.map((p) => {
              const meta = platformMeta[p.platform] || { icon: null, color: "#fff", bg: "rgba(255,255,255,0.06)", name: p.platform };
              return (
                <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: meta.bg, display: "flex", alignItems: "center", justifyContent: "center", color: meta.color }}>
                    {meta.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>{meta.name}</div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>@{p.username}</div>
                  </div>
                  <div style={{ textAlign: "right", minWidth: 100 }}>
                    <div className="font-mono-stat" style={{ fontSize: 13, fontWeight: 600 }}>{p.postCount}</div>
                    <div style={{ fontSize: 10, color: "var(--text-muted)" }}>total posts</div>
                  </div>
                  <div style={{ textAlign: "right", minWidth: 100 }}>
                    <span className="badge badge-success" style={{ fontSize: 10 }}>Connected</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
