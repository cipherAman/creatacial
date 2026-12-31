"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Download,
  Eye,
  Heart,
  Minus,
  Plus,
  Radio,
  UsersRound,
  X,
} from "lucide-react";
import {
  ThreadsIcon,
  InstagramIcon,
  YoutubeIcon,
  LinkedInIcon,
  FacebookIcon,
} from "@/components/icons";
import { analyticsRange, filterSeries } from "@/lib/analytics-range";
import { gql } from "@/lib/graphql-client";
import type {
  DashboardStats,
  PerformancePoint,
} from "@/lib/services/analytics.service";
import {
  formatMetric,
  PerformanceChart,
  Sparkline,
  type Metric,
} from "./performance-chart";
import DashboardLoading from "./loading";

const platforms: Record<
  string,
  { icon: React.ReactNode; color: string; name: string }
> = {
  THREADS: {
    icon: <ThreadsIcon size={19} />,
    color: "#202025",
    name: "Threads",
  },
  INSTAGRAM: {
    icon: <InstagramIcon size={19} />,
    color: "#dc337e",
    name: "Instagram",
  },
  YOUTUBE: {
    icon: <YoutubeIcon size={19} />,
    color: "#e02030",
    name: "YouTube",
  },
  LINKEDIN: {
    icon: <LinkedInIcon size={19} />,
    color: "#096ac1",
    name: "LinkedIn",
  },
  FACEBOOK: {
    icon: <FacebookIcon size={19} />,
    color: "#1877f2",
    name: "Facebook",
  },
};

const abbreviated = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});

const metrics = {
  followers: {
    label: "Followers",
    title: "Follower growth",
    icon: UsersRound,
    color: "#7051e8",
    total: "totalFollowers",
    growth: "followerGrowth",
  },
  engagement: {
    label: "Engagement",
    title: "Engagement rate",
    icon: Heart,
    color: "#dc4980",
    total: "totalEngagement",
    growth: "engagementGrowth",
  },
  reach: {
    label: "Reach",
    title: "Audience reach",
    icon: Radio,
    color: "#078e84",
    total: "totalReach",
    growth: "reachGrowth",
  },
  impressions: {
    label: "Impressions",
    title: "Impressions",
    icon: Eye,
    color: "#377be3",
    total: "totalImpressions",
    growth: "impressionsGrowth",
  },
} as const;

interface SocialAccount {
  id: string;
  platform: string;
  username: string;
  postCount: number;
}

interface Post {
  id: string;
  content: string;
  status: string;
  scheduledAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  platforms: { id: string; platform: string; username: string }[];
}

interface Overview {
  dashboardStats: DashboardStats;
  socialAccounts: SocialAccount[];
  posts: Post[];
  performanceTimeSeries: PerformancePoint[];
}

// Sample values stay isolated from connected accounts and their exports.
function sampleOverview(): Overview {
  const today = analyticsRange(1).end.getTime();
  const date = (offset: number) =>
    new Date(today + offset * 86400000).toISOString();
  const followers = [
    10100, 10260, 10200, 10590, 10540, 10620, 10840, 11030, 10920, 10710, 10770,
    10950, 11080, 11300, 11420, 11320, 11370, 11610, 11770, 11580, 11300, 11150,
    11067, 11380, 11680, 11800, 11720, 12130, 12200, 12450,
  ];
  const performanceTimeSeries = Array.from({ length: 90 }, (_, i) => ({
    date: date(i - 89).slice(0, 10),
    followers:
      followers[i - 60] ?? Math.round(8000 + i * 34 + 120 * Math.sin(i)),
    engagement: +(
      3.8 +
      i / 100 +
      0.45 * Math.sin((i - 89) * 0.75) +
      0.11 * Math.cos((i - 89) * 2)
    ).toFixed(2),
    reach: Math.round(
      18500 +
        i * 300 +
        3300 * Math.sin((i - 89) * 0.48) +
        950 * Math.sin((i - 89) * 1.85)
    ),
    impressions: Math.round(
      44800 +
        i * 500 +
        3800 * Math.sin((i - 89) * 0.74) +
        2900 * Math.sin((i - 89) * 1.38)
    ),
  }));
  const latest = performanceTimeSeries[89],
    previous = performanceTimeSeries[82];
  const growth = (key: Metric) => (latest[key] / previous[key] - 1) * 100;
  const socialAccounts = [
    {
      id: "demo1",
      platform: "INSTAGRAM",
      username: "creatacial.app",
      postCount: 24,
    },
    { id: "demo2", platform: "THREADS", username: "creatacial", postCount: 15 },
    {
      id: "demo3",
      platform: "LINKEDIN",
      username: "creatacial-inc",
      postCount: 3,
    },
  ];
  return {
    dashboardStats: {
      totalFollowers: latest.followers,
      totalEngagement: latest.engagement,
      totalReach: latest.reach,
      totalImpressions: latest.impressions,
      followerGrowth: growth("followers"),
      engagementGrowth: growth("engagement"),
      reachGrowth: growth("reach"),
      impressionsGrowth: growth("impressions"),
      accountCount: 3,
      postCount: 42,
      scheduledCount: 1,
    },
    socialAccounts,
    performanceTimeSeries,
    posts: [
      {
        id: "p1",
        content:
          "A closer look at our new analytics dashboard. Which metric do you check first?",
        status: "PUBLISHED",
        scheduledAt: null,
        publishedAt: date(-1),
        createdAt: date(-1),
        platforms: socialAccounts.slice(1),
      },
      {
        id: "p2",
        content: "Behind the scenes at our latest studio shoot 📷",
        status: "SCHEDULED",
        scheduledAt: date(1),
        publishedAt: null,
        createdAt: date(-2),
        platforms: socialAccounts.slice(0, 1),
      },
      {
        id: "p3",
        content: "Five ways to turn one idea into a week of posts",
        status: "DRAFT",
        scheduledAt: null,
        publishedAt: null,
        createdAt: date(-3),
        platforms: socialAccounts.slice(1, 2),
      },
    ],
  };
}

function exportSeries(series: PerformancePoint[], demo: boolean) {
  const rows = series.map(
    ({ date, followers, engagement, reach, impressions }) =>
      [date, followers, engagement, reach, impressions].join(",")
  );
  const csv = [
    "Date (UTC),Followers,Engagement (%),Reach,Impressions",
    ...rows,
  ].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" })
  );
  link.download = `creatacial-${demo ? "demo-" : ""}${series[0].date}-to-${series[series.length - 1].date}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function Platform({ name }: { name: string }) {
  const meta = platforms[name];
  return (
    <span
      className="channel-icon"
      role="img"
      aria-label={meta?.name ?? name}
      title={meta?.name ?? name}
      style={{ color: meta?.color }}
    >
      {meta?.icon ?? name[0]}
    </span>
  );
}

function Channels({ accounts }: { accounts: SocialAccount[] }) {
  return (
    <section className="overview-panel channel-list">
      <div className="panel-heading">
        <h2>
          Accounts <span className="channel-count">{accounts.length}</span>
        </h2>
        <Link href="/dashboard/accounts">
          Manage <ArrowUpRight size={15} />
        </Link>
      </div>
      <ul>
        {accounts.map((account) => (
          <li key={account.id}>
            <Platform name={account.platform} />
            <div>
              <strong>
                {platforms[account.platform]?.name ?? account.platform}
              </strong>
              <span title={account.username}>@{account.username}</span>
            </div>
            <span>
              {account.postCount.toLocaleString()}{" "}
              {account.postCount === 1 ? "post" : "posts"}
            </span>
          </li>
        ))}
      </ul>
      <Link className="connect-channel" href="/dashboard/accounts">
        <Plus size={16} /> Connect account
      </Link>
    </section>
  );
}

function statusLabel(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function RecentPosts({ posts, demo }: { posts: Post[]; demo: boolean }) {
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<Post | null>(null);
  const details = useRef<HTMLDialogElement>(null);
  const visible = posts.filter((post) => !status || post.status === status);
  return (
    <section className="overview-panel recent-posts">
      <div className="panel-heading">
        <h2>Recent posts</h2>
        {posts.length > 0 && (
          <select
            aria-label="Filter recent posts by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {Array.from(new Set(posts.map((post) => post.status))).map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
        )}
      </div>
      {posts.length === 0 ? (
        <Link className="connect-channel" href="/dashboard/compose">
          <Plus size={16} /> Create your first post
        </Link>
      ) : (
        <div>
          <div className="post-row post-columns" aria-hidden="true">
            <span>Post</span>
            <span>Channels</span>
            <span>Date</span>
            <span>Status</span>
          </div>
          {visible.map((post) => {
            const date = new Date(
              post.publishedAt || post.scheduledAt || post.createdAt
            );
            return (
              <button
                key={post.id}
                className="post-row"
                onClick={() => {
                  setSelected(post);
                  details.current?.showModal();
                }}
              >
                <span className="post-excerpt">
                  {post.content || "Media post"}
                </span>
                <span className="post-platforms">
                  {post.platforms.slice(0, 3).map((p) => (
                    <Platform key={p.id} name={p.platform} />
                  ))}
                  {post.platforms.length > 3
                    ? `+${post.platforms.length - 3}`
                    : !post.platforms.length && "—"}
                </span>
                <time
                  title={date.toLocaleString()}
                  dateTime={date.toISOString()}
                >
                  {date.toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </time>
                <span className="post-state" data-status={post.status}>
                  {statusLabel(post.status)}
                </span>
                <ChevronRight size={16} />
              </button>
            );
          })}
        </div>
      )}
      <dialog
        className="workspace-dialog"
        aria-label="Post details"
        ref={details}
        onClick={(e) => {
          if (e.target === e.currentTarget) details.current?.close();
        }}
      >
        <div className="post-detail">
          <div className="panel-heading">
            <h2>{demo ? "Demo post" : "Post details"}</h2>
            <button
              className="work-icon"
              aria-label="Close details"
              onClick={() => details.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          {selected && (
            <>
              <span className="post-state" data-status={selected.status}>
                {statusLabel(selected.status)}
              </span>
              <p>{selected.content || "Media post"}</p>
              {selected.platforms.map((p) => (
                <div className="post-platforms" key={p.id}>
                  <Platform name={p.platform} /> @{p.username}
                </div>
              ))}
              <Link
                className="work-action work-primary"
                href={
                  demo
                    ? "/dashboard/compose"
                    : `/dashboard/compose?edit=${selected.id}`
                }
              >
                {demo ? "Create a post" : "Open in composer"}{" "}
                <ArrowRight size={16} />
              </Link>
            </>
          )}
        </div>
      </dialog>
    </section>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [demo, setDemo] = useState(false);
  const [metric, setMetric] = useState<Metric>("followers");
  const [quarter, setQuarter] = useState<PerformancePoint[] | null>(null);
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [seriesError, setSeriesError] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void gql<Overview>(
      `query GetDashboardData {
      dashboardStats {
        totalFollowers totalEngagement totalReach totalImpressions
        followerGrowth engagementGrowth reachGrowth impressionsGrowth
        accountCount postCount scheduledCount
      }
      socialAccounts { id platform username postCount }
      posts(limit: 5) {
        id content status scheduledAt publishedAt createdAt
        platforms { id platform username }
      }
      performanceTimeSeries(days: 30) { date followers engagement reach impressions }
    }`,
      undefined,
      { signal: controller.signal }
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        const showSample =
          !result.socialAccounts.length && !result.posts.length;
        setDemo(showSample);
        setData(showSample ? sampleOverview() : result);
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          setError(err.message || "Couldn’t load your dashboard.");
      });
    return () => controller.abort();
  }, []);

  const fetching = !demo && days === 90 && !quarter;
  useEffect(() => {
    if (!fetching) return;
    const controller = new AbortController();
    void gql<{ performanceTimeSeries: PerformancePoint[] }>(
      `query GetQuarterSeries { performanceTimeSeries(days: 90) { date followers engagement reach impressions } }`,
      undefined,
      { signal: controller.signal }
    )
      .then((result) => {
        if (!controller.signal.aborted)
          setQuarter(result.performanceTimeSeries);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDays(30);
          setSeriesError("Couldn’t load 90 days. Showing 30 days instead.");
        }
      });
    return () => controller.abort();
  }, [fetching]);

  if (error)
    return (
      <div className="work-loading" role="alert">
        {error}
        <button className="work-action" onClick={() => location.reload()}>
          Try again
        </button>
      </div>
    );
  if (!data) return <DashboardLoading />;

  const stats = data.dashboardStats;
  const series = filterSeries(
    quarter ?? data.performanceTimeSeries,
    analyticsRange(days).start
  );
  const active = metrics[metric];

  return (
    <div className="overview">
      <div className="overview-title">
        <div>
          <h1>Overview {demo && <span>Demo data</span>}</h1>
          {demo ? (
            <p>
              <Link href="/dashboard/accounts">Connect an account</Link> to see
              your own performance.
            </p>
          ) : (
            <p>
              {stats.accountCount} connected{" "}
              {stats.accountCount === 1 ? "account" : "accounts"} ·{" "}
              {stats.postCount} total posts · {stats.scheduledCount} scheduled
            </p>
          )}
        </div>
        <div className="overview-actions">
          <Link className="work-action" href="/dashboard/calendar">
            <CalendarDays size={16} /> Calendar
          </Link>
          <button
            className="work-action"
            onClick={() => exportSeries(series, demo)}
            disabled={fetching || !series.length}
          >
            <Download size={16} /> Export CSV
          </button>
        </div>
      </div>

      <div
        className="metric-strip"
        role="group"
        aria-label="Choose a chart metric"
      >
        {(Object.keys(metrics) as Metric[]).map((key) => {
          const { color, icon: Icon, label, total, growth } = metrics[key];
          const value = stats[total];
          const fullValue = formatMetric(value, key);
          const change = stats[growth];
          const Direction =
            change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : Minus;
          return (
            <button
              key={key}
              className="metric-card"
              aria-pressed={metric === key}
              aria-controls="performance"
              onClick={() => setMetric(key)}
              style={{ "--metric": color } as React.CSSProperties}
            >
              <span className="metric-label">
                <i>
                  <Icon size={17} />
                </i>
                {label}
              </span>
              <strong title={fullValue} aria-label={fullValue}>
                {value >= 100000 ? abbreviated.format(value) : fullValue}
              </strong>
              <span className="metric-change">
                <span
                  className={change > 0 ? "gain" : change < 0 ? "loss" : ""}
                >
                  <Direction size={14} />
                  <span className="sr-only">
                    {change < 0 ? "Down" : change > 0 ? "Up" : "Unchanged"}
                  </span>
                  {Math.abs(change).toFixed(1)}%
                </span>{" "}
                vs last week
              </span>
              <Sparkline series={series} metric={key} />
            </button>
          );
        })}
      </div>

      <div className="overview-grid">
        <section
          className="overview-panel performance"
          id="performance"
          style={{ "--metric": active.color } as React.CSSProperties}
        >
          <div className="panel-heading">
            <div>
              <h2 aria-live="polite">{active.title}</h2>
              <p>Across all accounts</p>
            </div>
            <div
              className="range-controls"
              role="group"
              aria-label="Chart date range"
            >
              {([7, 30, 90] as const).map((range) => (
                <button
                  key={range}
                  aria-pressed={days === range}
                  onClick={() => {
                    setSeriesError("");
                    setDays(range);
                  }}
                >
                  {range}d
                </button>
              ))}
            </div>
          </div>
          {seriesError && <p role="alert">{seriesError}</p>}
          {fetching ? (
            <div className="work-loading" role="status">
              Loading 90 days…
            </div>
          ) : (
            <PerformanceChart
              key={metric + days}
              series={series}
              metric={metric}
            />
          )}
        </section>
        <Channels accounts={data.socialAccounts} />
      </div>
      <RecentPosts posts={data.posts} demo={demo} />
    </div>
  );
}
