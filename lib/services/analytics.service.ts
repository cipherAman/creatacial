// ─── Analytics Service ──────────────────────────────────
// Aggregates, normalizes, and caches analytics data.
// Uses snapshots synced by the analytics worker — never queries live APIs.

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

export class AnalyticsService {
  static async getDashboardStats(userId: string): Promise<DashboardStats> {
    const cacheKey = `analytics:dash:${userId}`;
    const cached = await cacheGet<DashboardStats>(cacheKey);
    if (cached) return cached;

    const [accounts, postCount, scheduledCount] = await Promise.all([
      prisma.socialAccount.findMany({
        where: { userId, isActive: true },
        select: { id: true },
      }),
      prisma.post.count({ where: { userId } }),
      prisma.post.count({ where: { userId, status: "SCHEDULED" } }),
    ]);
    const ids = accounts.map((a) => a.id);

    if (!ids.length) {
      const emptyStats: DashboardStats = {
        totalFollowers: 0,
        totalEngagement: 0,
        totalReach: 0,
        totalImpressions: 0,
        followerGrowth: 0,
        engagementGrowth: 0,
        reachGrowth: 0,
        impressionsGrowth: 0,
        accountCount: 0,
        postCount,
        scheduledCount,
      };
      await cacheSet(cacheKey, emptyStats, 600);
      return emptyStats;
    }

    const weekAgo = new Date();
    weekAgo.setUTCDate(weekAgo.getUTCDate() - 7);

    const [latest, prev] = await Promise.all([
      prisma.analyticsSnapshot.findMany({
        where: { accountId: { in: ids } },
        orderBy: { date: "desc" },
        distinct: ["accountId"],
      }),
      prisma.analyticsSnapshot.findMany({
        where: { accountId: { in: ids }, date: { lte: weekAgo } },
        orderBy: { date: "desc" },
        distinct: ["accountId"],
      }),
    ]);

    const cur = latest.reduce(
      (a, s) => ({ f: a.f + s.followers, e: a.e + s.engagement, r: a.r + s.reach, i: a.i + s.impressions }),
      { f: 0, e: 0, r: 0, i: 0 }
    );
    const old = prev.reduce(
      (a, s) => ({ f: a.f + s.followers, e: a.e + s.engagement, r: a.r + s.reach, i: a.i + s.impressions }),
      { f: 0, e: 0, r: 0, i: 0 }
    );

    const stats: DashboardStats = {
      totalFollowers: cur.f,
      totalEngagement: cur.e,
      totalReach: cur.r,
      totalImpressions: cur.i,
      followerGrowth: calcGrowth(cur.f, old.f),
      engagementGrowth: calcGrowth(cur.e, old.e),
      reachGrowth: calcGrowth(cur.r, old.r),
      impressionsGrowth: calcGrowth(cur.i, old.i),
      accountCount: ids.length,
      postCount,
      scheduledCount,
    };

    await cacheSet(cacheKey, stats, 600);
    return stats;
  }

  static async getFollowerTimeSeries(userId: string, days = 30): Promise<TimeSeriesPoint[]> {
    const safeDays = Math.min(365, Math.max(1, days));
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - safeDays);

    const accounts = await prisma.socialAccount.findMany({
      where: { userId, isActive: true },
      select: { id: true },
    });
    if (!accounts.length) return [];

    const snaps = await prisma.analyticsSnapshot.findMany({
      where: { accountId: { in: accounts.map((a) => a.id) }, date: { gte: since } },
      orderBy: { date: "asc" },
      select: { date: true, followers: true },
    });

    const map = new Map<string, number>();
    for (const s of snaps) {
      const d = s.date.toISOString().split("T")[0]!;
      map.set(d, (map.get(d) ?? 0) + s.followers);
    }
    return Array.from(map.entries()).map(([date, value]) => ({ date, value }));
  }

  static async getAccountAnalytics(userId: string, accountId: string, days = 30): Promise<AccountStats | null> {
    const safeDays = Math.min(365, Math.max(1, days));
    const cacheKey = `analytics:account:${userId}:${accountId}:${safeDays}`;
    const cached = await cacheGet<AccountStats>(cacheKey);
    if (cached) return cached;

    const weekAgo = new Date();
    weekAgo.setUTCDate(weekAgo.getUTCDate() - 7);
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - safeDays);

    const [account, latest, prev, snaps, recentPostsRaw] = await Promise.all([
      prisma.socialAccount.findFirst({
        where: { id: accountId, userId, isActive: true },
        include: { _count: { select: { posts: true } } },
      }),
      prisma.analyticsSnapshot.findFirst({
        where: { accountId },
        orderBy: { date: "desc" },
      }),
      prisma.analyticsSnapshot.findFirst({
        where: { accountId, date: { lte: weekAgo } },
        orderBy: { date: "desc" },
      }),
      prisma.analyticsSnapshot.findMany({
        where: { accountId, date: { gte: since } },
        orderBy: { date: "asc" },
        select: { date: true, followers: true },
      }),
      prisma.postPlatform.findMany({
        where: { accountId },
        orderBy: { publishedAt: "desc" },
        take: 10,
        include: { post: { select: { content: true } } },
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
      engagementGrowth: calcGrowth(latest?.engagement ?? 0, prev?.engagement ?? 0),
      reachGrowth: calcGrowth(latest?.reach ?? 0, prev?.reach ?? 0),
      impressionsGrowth: calcGrowth(latest?.impressions ?? 0, prev?.impressions ?? 0),
      timeSeries,
      postCount: account._count.posts,
      recentPosts,
    };

    await cacheSet(cacheKey, stats, 300);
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
        create: { accountId, date: today, ...data, metadata: data.metadata as any },
        update: { ...data, metadata: data.metadata as any },
      }),
      prisma.socialAccount.findUnique({
        where: { id: accountId },
        select: { userId: true },
      }),
    ]);

    if (account) {
      await Promise.all([
        cacheDel(`analytics:dash:${account.userId}`),
        cacheDel(`analytics:account:${account.userId}:${accountId}:7`),
        cacheDel(`analytics:account:${account.userId}:${accountId}:14`),
        cacheDel(`analytics:account:${account.userId}:${accountId}:30`),
        cacheDel(`analytics:account:${account.userId}:${accountId}:90`),
      ]);
    }

    return result;
  }
}
