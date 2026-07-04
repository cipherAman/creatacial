// ─── Analytics Service ──────────────────────────────────
// Aggregates, normalizes, and caches analytics data.
// Uses snapshots synced by the analytics worker — never queries live APIs.

import { prisma } from "@/lib/prisma";
import { cacheGet, cacheSet } from "@/lib/redis";

export interface DashboardStats {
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

export interface TimeSeriesPoint {
  date: string;
  value: number;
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
      return { totalFollowers: 0, totalEngagement: 0, totalReach: 0, totalImpressions: 0, followerGrowth: 0, engagementGrowth: 0, accountCount: 0, postCount: 0, scheduledCount: 0 };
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
      (a, s) => ({ f: a.f + s.followers, e: a.e + s.engagement }),
      { f: 0, e: 0 }
    );

    const stats: DashboardStats = {
      totalFollowers: cur.f,
      totalEngagement: cur.e,
      totalReach: cur.r,
      totalImpressions: cur.i,
      followerGrowth: old.f ? ((cur.f - old.f) / old.f) * 100 : 0,
      engagementGrowth: old.e ? ((cur.e - old.e) / old.e) * 100 : 0,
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

  static async saveSnapshot(accountId: string, data: { followers: number; following: number; totalPosts: number; engagement: number; reach: number; impressions: number; clicks?: number; shares?: number; metadata?: Record<string, unknown> }) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return prisma.analyticsSnapshot.upsert({
      where: { accountId_date: { accountId, date: today } },
      create: { accountId, date: today, ...data, metadata: data.metadata as any },
      update: { ...data, metadata: data.metadata as any },
    });
  }
}
