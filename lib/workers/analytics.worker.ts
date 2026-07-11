// ─── Analytics Worker ───────────────────────────────────
// Syncs analytics data from social platforms into snapshots.

import { Worker } from "bullmq";
import { QUEUES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { SocialService } from "@/lib/services/social.service";
import { AnalyticsService } from "@/lib/services/analytics.service";
import { getProvider } from "@/lib/providers";
import type { AnalyticsJobData } from "@/lib/queues";

import IORedis from "ioredis";

const connection = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: null,
}) as any;

export const analyticsWorker = new Worker<AnalyticsJobData>(
  QUEUES.ANALYTICS,
  async (job) => {
    const { accountId, type } = job.data;

    const account = await prisma.socialAccount.findUnique({
      where: { id: accountId },
      select: { platform: true },
    });
    if (!account) throw new Error(`Account ${accountId} not found`);

    const accessToken = await SocialService.getAccessToken(accountId);
    const provider = getProvider(account.platform);
    const isMock = accessToken === "mock_access_token";

    if (type === "sync_profile" || type === "full_sync") {
      const analytics = isMock
        ? {
            followers: 1250,
            following: 340,
            totalPosts: 45,
            engagement: 5.6,
            reach: 8900,
            impressions: 12000,
          }
        : await provider.getAnalytics(accessToken);
      await AnalyticsService.saveSnapshot(accountId, analytics);
    }

    if (type === "sync_post_metrics" && job.data.postId) {
      const metrics = isMock
        ? {
            likes: 42,
            comments: 7,
            shares: 3,
            reach: 345,
            impressions: 480,
          }
        : await provider.getPostMetrics(accessToken, job.data.postId);
      await prisma.postPlatform.updateMany({
        where: { accountId, platformPostId: job.data.postId },
        data: { metrics: metrics as object },
      });
    }
  },
  { connection, concurrency: 3 }
);

analyticsWorker.on("failed", (job, err) => {
  console.error(`[AnalyticsWorker] Job ${job?.id} failed:`, err.message);
});
