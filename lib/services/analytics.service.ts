// ─── Analytics Service ──────────────────────────────────
// Aggregates, normalizes, and caches analytics data.
// Uses snapshots synced by the analytics worker — never queries live APIs.

import { analyticsRange, filterSeries } from "@/lib/analytics-range";
import { prisma } from "@/lib/prisma";
import { cacheGet, cacheSet, cacheDel } from "@/lib/redis";

export interface DashboardStats {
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

export interface TimeSeriesPoint {
  date: string;
  value: number;
}

export interface PerformancePoint {
  date: string;
  followers: number;
  engagement: number;
  reach: number;
  impressions: number;
}

export interface PostAnalytics {
  id: string;
  content: string;
  publishedAt: string | null;
  likes: number;
  comments: number;
  shares: number;
  reach: number;
  impressions: number;
}

export interface AccountStats {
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
  timeSeries: TimeSeriesPoint[];
  postCount: number;
  recentPosts: PostAnalytics[];
}

function calcGrowth(current: number, previous: number): number {
  if (previous) return ((current - previous) / previous) * 100;
  return current > 0 ? 100 : 0;
}

type DashboardTotals = Pick<
  DashboardStats,
  | "totalFollowers"
  | "totalEngagement"
  | "totalReach"
  | "totalImpressions"
  | "accountCount"
  | "postCount"
  | "scheduledCount"
> & {
  previousFollowers: number;
  previousEngagement: number;
  previousReach: number;
  previousImpressions: number;
};

// Keep one window per user/account. Smaller ranges can reuse a wider window,
// and syncing a snapshot invalidates all requested day counts in one DEL.
interface CachedWindow<T> {
  start: number;
  end: number;
  data: T;
}

const dashboardKey = (userId: string) => `analytics:dash:${userId}`;
const seriesKey = (userId: string) => `analytics:performance:${userId}`;
const accountKey = (userId: string, accountId: string) =>
  `analytics:detail:${userId}:${accountId}`;

export class AnalyticsService {
  static invalidateAccount(userId: string, accountId: string) {
    return cacheDel(
      dashboardKey(userId),
      seriesKey(userId),
      accountKey(userId, accountId),
      `accounts:${userId}`
    );
  }

  static invalidatePosts(userId: string, accountIds: string[]) {
    return cacheDel(
      dashboardKey(userId),
      `accounts:${userId}`,
      ...accountIds.map((id) => accountKey(userId, id))
    );
  }

  static async getDashboardStats(userId: string): Promise<DashboardStats> {
    const cacheKey = dashboardKey(userId);
    const cached = await cacheGet<DashboardStats>(cacheKey);
    if (cached) return cached;

    // Each lateral lookup can stop at one row in the (accountId, date) index.
    // Aggregate posts separately so neither counts nor metrics multiply on join.
    const [totals] = await prisma.$queryRaw<DashboardTotals[]>`
      SELECT metrics.*, posts.*
      FROM (
        SELECT COUNT(*)::int AS "accountCount",
          COALESCE(SUM(latest.followers), 0)::float8 AS "totalFollowers",
          COALESCE(SUM(latest.engagement), 0) AS "totalEngagement",
          COALESCE(SUM(latest.reach), 0)::float8 AS "totalReach",
          COALESCE(SUM(latest.impressions), 0)::float8 AS "totalImpressions",
          COALESCE(SUM(prior.followers), 0)::float8 AS "previousFollowers",
          COALESCE(SUM(prior.engagement), 0) AS "previousEngagement",
          COALESCE(SUM(prior.reach), 0)::float8 AS "previousReach",
          COALESCE(SUM(prior.impressions), 0)::float8 AS "previousImpressions"
        FROM "SocialAccount" a
        LEFT JOIN LATERAL (
          SELECT followers, engagement, reach, impressions
          FROM "AnalyticsSnapshot" WHERE "accountId" = a.id
          ORDER BY date DESC LIMIT 1
        ) latest ON true
        LEFT JOIN LATERAL (
          SELECT followers, engagement, reach, impressions
          FROM "AnalyticsSnapshot" WHERE "accountId" = a.id
            AND date <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - 7
          ORDER BY date DESC LIMIT 1
        ) prior ON true
        WHERE a."userId" = ${userId} AND a."isActive"
      ) metrics
      CROSS JOIN (
        SELECT COUNT(*)::int AS "postCount",
          COUNT(*) FILTER (WHERE status = 'SCHEDULED')::int AS "scheduledCount"
        FROM "Post" WHERE "userId" = ${userId}
      ) posts
    `;
    const {
      previousFollowers,
      previousEngagement,
      previousReach,
      previousImpressions,
      ...current
    } = totals;
    const stats = {
      ...current,
      followerGrowth: calcGrowth(current.totalFollowers, previousFollowers),
      engagementGrowth: calcGrowth(current.totalEngagement, previousEngagement),
      reachGrowth: calcGrowth(current.totalReach, previousReach),
      impressionsGrowth: calcGrowth(
        current.totalImpressions,
        previousImpressions
      ),
    };
    await cacheSet(cacheKey, stats, 600);
    return stats;
  }

  static async getLatestFollowers(userId: string) {
    const rows = await prisma.$queryRaw<
      { id: string; followers: number | null }[]
    >`
      SELECT a.id, (
        SELECT followers FROM "AnalyticsSnapshot" WHERE "accountId" = a.id
        ORDER BY date DESC LIMIT 1
      ) AS followers
      FROM "SocialAccount" a WHERE a."userId" = ${userId} AND a."isActive"
    `;
    return new Map(rows.map(({ id, followers }) => [id, followers]));
  }

  static async getFollowerTimeSeries(
    userId: string,
    days = 30
  ): Promise<TimeSeriesPoint[]> {
    const points = await this.getPerformanceTimeSeries(userId, days);
    return points.map(({ date, followers }) => ({ date, value: followers }));
  }

  static async getPerformanceTimeSeries(
    userId: string,
    days = 30
  ): Promise<PerformancePoint[]> {
    const { start, end } = analyticsRange(days);
    const cacheKey = seriesKey(userId);
    const cached = await cacheGet<CachedWindow<PerformancePoint[]>>(cacheKey);
    if (
      cached &&
      cached.end === end.getTime() &&
      cached.start <= start.getTime()
    ) {
      return filterSeries(cached.data, start);
    }

    const snapshots = await prisma.analyticsSnapshot.groupBy({
      by: ["date"],
      where: {
        account: { userId, isActive: true },
        date: { gte: start, lte: end },
      },
      orderBy: { date: "asc" },
      _sum: { followers: true, engagement: true, reach: true, impressions: true },
    });
    const points = snapshots.map((s) => ({
      date: s.date.toISOString().slice(0, 10),
      followers: s._sum.followers ?? 0,
      engagement: s._sum.engagement ?? 0,
      reach: s._sum.reach ?? 0,
      impressions: s._sum.impressions ?? 0,
    }));
    await cacheSet(
      cacheKey,
      { start: start.getTime(), end: end.getTime(), data: points },
      300
    );
    return points;
  }

  static async getAccountAnalytics(
    userId: string,
    accountId: string,
    days = 30
  ): Promise<AccountStats | null> {
    const { start, end } = analyticsRange(days);
    const cacheKey = accountKey(userId, accountId);
    const cached = await cacheGet<CachedWindow<AccountStats>>(cacheKey);
    if (
      cached &&
      cached.end === end.getTime() &&
      cached.start <= start.getTime()
    ) {
      return {
        ...cached.data,
        timeSeries: filterSeries(cached.data.timeSeries, start),
      };
    }

    const weekAgo = new Date(end);
    weekAgo.setUTCDate(end.getUTCDate() - 7);
    const metrics = {
      followers: true,
      engagement: true,
      reach: true,
      impressions: true,
    } as const;
    const [account, latest, prev, snaps, recentPostsRaw] = await Promise.all([
      prisma.socialAccount.findFirst({
        where: { id: accountId, userId, isActive: true },
        select: { _count: { select: { posts: true } } },
      }),
      prisma.analyticsSnapshot.findFirst({
        where: { accountId },
        orderBy: { date: "desc" },
        select: {
          ...metrics,
          following: true,
          totalPosts: true,
          clicks: true,
          shares: true,
        },
      }),
      prisma.analyticsSnapshot.findFirst({
        where: { accountId, date: { lte: weekAgo } },
        orderBy: { date: "desc" },
        select: metrics,
      }),
      prisma.analyticsSnapshot.findMany({
        where: { accountId, date: { gte: start, lte: end } },
        orderBy: { date: "asc" },
        select: { date: true, followers: true },
      }),
      prisma.postPlatform.findMany({
        where: { accountId },
        orderBy: { publishedAt: "desc" },
        take: 10,
        select: {
          id: true,
          platformContent: true,
          publishedAt: true,
          metrics: true,
          post: { select: { content: true } },
        },
      }),
    ]);

    if (!account) return null;

    const timeSeries: TimeSeriesPoint[] = snaps.map((s) => ({
      date: s.date.toISOString().split("T")[0]!,
      value: s.followers,
    }));

    const recentPosts: PostAnalytics[] = recentPostsRaw.map((p) => {
      const metrics = (p.metrics as Record<string, number> | null) || {};
      return {
        id: p.id,
        content: p.platformContent || p.post.content,
        publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
        likes: metrics.likes ?? 0,
        comments: metrics.comments ?? 0,
        shares: metrics.shares ?? 0,
        reach: metrics.reach ?? 0,
        impressions: metrics.impressions ?? 0,
      };
    });

    const stats: AccountStats = {
      accountId,
      followers: latest?.followers ?? 0,
      following: latest?.following ?? 0,
      totalPosts: latest?.totalPosts ?? 0,
      engagement: latest?.engagement ?? 0,
      reach: latest?.reach ?? 0,
      impressions: latest?.impressions ?? 0,
      clicks: latest?.clicks ?? 0,
      shares: latest?.shares ?? 0,
      followerGrowth: calcGrowth(latest?.followers ?? 0, prev?.followers ?? 0),
      engagementGrowth: calcGrowth(
        latest?.engagement ?? 0,
        prev?.engagement ?? 0
      ),
      reachGrowth: calcGrowth(latest?.reach ?? 0, prev?.reach ?? 0),
      impressionsGrowth: calcGrowth(
        latest?.impressions ?? 0,
        prev?.impressions ?? 0
      ),
      timeSeries,
      postCount: account._count.posts,
      recentPosts,
    };

    await cacheSet(
      cacheKey,
      { start: start.getTime(), end: end.getTime(), data: stats },
      300
    );
    return stats;
  }

  static async saveSnapshot(
    accountId: string,
    data: {
      followers: number;
      following: number;
      totalPosts: number;
      engagement: number;
      reach: number;
      impressions: number;
      clicks?: number;
      shares?: number;
      metadata?: Record<string, unknown>;
    }
  ) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [result, account] = await Promise.all([
      prisma.analyticsSnapshot.upsert({
        where: { accountId_date: { accountId, date: today } },
        create: {
          accountId,
          date: today,
          ...data,
          metadata: data.metadata as any,
        },
        update: { ...data, metadata: data.metadata as any },
      }),
      prisma.socialAccount.findUnique({
        where: { id: accountId },
        select: { userId: true },
      }),
    ]);

    if (account) {
      await cacheDel(
        dashboardKey(account.userId),
        seriesKey(account.userId),
        accountKey(account.userId, accountId)
      );
    }

    return result;
  }
}
