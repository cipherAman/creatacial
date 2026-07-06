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

export class AnalyticsService {
  static async getDashboardStats(userId: string): Promise<DashboardStats> {
    const cacheKey = `analytics:dash:${userId}`;
    const cached = await cacheGet<DashboardStats>(cacheKey);
    if (cached) return cached;

    const accounts = await prisma.socialAccount.findMany({
      where: { userId, isActive: true },
      select: { id: true },
    });
    const ids = accounts.map((a) => a.id);

    if (!ids.length) {
      return { totalFollowers: 0, totalEngagement: 0, totalReach: 0, totalImpressions: 0, followerGrowth: 0, engagementGrowth: 0, reachGrowth: 0, impressionsGrowth: 0, accountCount: 0, postCount: 0, scheduledCount: 0 };
    }

    const latest = await prisma.analyticsSnapshot.findMany({
      where: { accountId: { in: ids } },
      orderBy: { date: "desc" },
      distinct: ["accountId"],
    });

    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const prev = await prisma.analyticsSnapshot.findMany({
      where: { accountId: { in: ids }, date: { lte: weekAgo } },
      orderBy: { date: "desc" },
      distinct: ["accountId"],
    });

    const [postCount, scheduledCount] = await Promise.all([
      prisma.post.count({ where: { userId } }),
      prisma.post.count({ where: { userId, status: "SCHEDULED" } }),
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
      followerGrowth: old.f ? ((cur.f - old.f) / old.f) * 100 : (cur.f > 0 ? 100 : 0),
      engagementGrowth: old.e ? ((cur.e - old.e) / old.e) * 100 : (cur.e > 0 ? 100 : 0),
      reachGrowth: old.r ? ((cur.r - old.r) / old.r) * 100 : (cur.r > 0 ? 100 : 0),
      impressionsGrowth: old.i ? ((cur.i - old.i) / old.i) * 100 : (cur.i > 0 ? 100 : 0),
      accountCount: ids.length,
      postCount,
      scheduledCount,
    };

    await cacheSet(cacheKey, stats, 600);
    return stats;
  }

  static async getFollowerTimeSeries(userId: string, days = 30): Promise<TimeSeriesPoint[]> {
    const since = new Date();
    since.setDate(since.getDate() - days);
    const accounts = await prisma.socialAccount.findMany({ where: { userId, isActive: true }, select: { id: true } });
    const snaps = await prisma.analyticsSnapshot.findMany({
      where: { accountId: { in: accounts.map((a) => a.id) }, date: { gte: since } },
      orderBy: { date: "asc" },
    });
    const map = new Map<string, number>();
    for (const s of snaps) {
      const d = s.date.toISOString().split("T")[0]!;
      map.set(d, (map.get(d) ?? 0) + s.followers);
    }
    return Array.from(map.entries()).map(([date, value]) => ({ date, value }));
  }

  static async getAccountAnalytics(userId: string, accountId: string, days = 30): Promise<AccountStats | null> {
    // Verify the account belongs to the user
    const account = await prisma.socialAccount.findFirst({
      where: { id: accountId, userId, isActive: true },
      include: { _count: { select: { posts: true } } },
    });
    if (!account) return null;

    const cacheKey = `analytics:account:${accountId}:${days}`;
    const cached = await cacheGet<AccountStats>(cacheKey);
    if (cached) return cached;

    // Latest snapshot
    const latest = await prisma.analyticsSnapshot.findFirst({
      where: { accountId },
      orderBy: { date: "desc" },
    });

    // Snapshot from ~7 days ago for growth calc
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const prev = await prisma.analyticsSnapshot.findFirst({
      where: { accountId, date: { lte: weekAgo } },
      orderBy: { date: "desc" },
    });

    // Time series
    const since = new Date();
    since.setDate(since.getDate() - days);
    const snaps = await prisma.analyticsSnapshot.findMany({
      where: { accountId, date: { gte: since } },
      orderBy: { date: "asc" },
    });

    const timeSeries: TimeSeriesPoint[] = snaps.map((s) => ({
      date: s.date.toISOString().split("T")[0]!,
      value: s.followers,
    }));

    const postCount = account._count.posts;

    const recentPostsRaw = await prisma.postPlatform.findMany({
      where: { accountId },
      orderBy: { publishedAt: "desc" },
      take: 10,
      include: { post: true }
    });

    const recentPosts: PostAnalytics[] = recentPostsRaw.map(p => {
      const metrics = (p.metrics as any) || {};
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
      followerGrowth: prev && prev.followers ? ((( latest?.followers ?? 0) - prev.followers) / prev.followers) * 100 : ((latest?.followers ?? 0) > 0 ? 100 : 0),
      engagementGrowth: prev && prev.engagement ? (((latest?.engagement ?? 0) - prev.engagement) / prev.engagement) * 100 : ((latest?.engagement ?? 0) > 0 ? 100 : 0),
      reachGrowth: prev && prev.reach ? (((latest?.reach ?? 0) - prev.reach) / prev.reach) * 100 : ((latest?.reach ?? 0) > 0 ? 100 : 0),
      impressionsGrowth: prev && prev.impressions ? (((latest?.impressions ?? 0) - prev.impressions) / prev.impressions) * 100 : ((latest?.impressions ?? 0) > 0 ? 100 : 0),
      timeSeries,
      postCount,
      recentPosts,
    };

    await cacheSet(cacheKey, stats, 300);
    return stats;
  }

  static async saveSnapshot(accountId: string, data: { followers: number; following: number; totalPosts: number; engagement: number; reach: number; impressions: number; clicks?: number; shares?: number; metadata?: Record<string, unknown> }) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const result = await prisma.analyticsSnapshot.upsert({
      where: { accountId_date: { accountId, date: today } },
      create: { accountId, date: today, ...data, metadata: data.metadata as any },
      update: { ...data, metadata: data.metadata as any },
    });

    // Invalidate caches
    const account = await prisma.socialAccount.findUnique({ where: { id: accountId }, select: { userId: true } });
    const keysToInvalidate = [
      `analytics:account:${accountId}:7`,
      `analytics:account:${accountId}:14`,
      `analytics:account:${accountId}:30`
    ];
    if (account) {
      keysToInvalidate.push(`analytics:dashboard:${account.userId}`);
      keysToInvalidate.push(`analytics:timeseries:${account.userId}:30`); // Invalidate the combined timeseries too!
    }

    await Promise.all(keysToInvalidate.map(k => cacheDel(k)));

    return result;
  }
}
