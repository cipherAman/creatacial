// ─── Publish Worker ─────────────────────────────────────
// Processes post publishing jobs — picks up scheduled/queued posts
// and publishes them via the social provider layer.

import { Worker } from "bullmq";
import { QUEUES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { SocialService } from "@/lib/services/social.service";
import { getProvider } from "@/lib/providers";
import { enqueueNotification } from "@/lib/queues";
import type { PublishJobData } from "@/lib/queues";

import IORedis from "ioredis";

const connection = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: null,
}) as any;

async function updateParentPostStatus(postId: string) {
  const platforms = await prisma.postPlatform.findMany({
    where: { postId },
  });

  const statuses = platforms.map((p) => p.status);
  const allFinished = statuses.every((s) => s === "PUBLISHED" || s === "FAILED" || s === "CANCELLED");

  if (allFinished) {
    const anyFailed = statuses.some((s) => s === "FAILED");
    const anyPublished = statuses.some((s) => s === "PUBLISHED");
    const finalStatus = anyFailed ? "FAILED" : "PUBLISHED";

    await prisma.post.update({
      where: { id: postId },
      data: {
        status: finalStatus,
        publishedAt: anyPublished ? new Date() : null,
      },
    });
  } else {
    const anyPublishing = statuses.some((s) => s === "PUBLISHING");
    if (anyPublishing) {
      await prisma.post.update({
        where: { id: postId },
        data: { status: "PUBLISHING" },
      });
    }
  }
}

export const publishWorker = new Worker<PublishJobData>(
  QUEUES.PUBLISH,
  async (job) => {
    const { postId, postPlatformId, accountId, content, mediaUrls } = job.data;

    // Get platform info
    const account = await prisma.socialAccount.findUnique({
      where: { id: accountId },
      select: { platform: true, userId: true },
    });
    if (!account) throw new Error(`Account ${accountId} not found`);

    // Update status to PUBLISHING
    await prisma.postPlatform.update({
      where: { id: postPlatformId },
      data: { status: "PUBLISHING" },
    });

    await prisma.post.update({
      where: { id: postId },
      data: { status: "PUBLISHING" },
    });

    try {
      // Get decrypted token
      const accessToken = await SocialService.getAccessToken(accountId);
      const provider = getProvider(account.platform);

      // Fetch latest post title, metadata, and tags
      const dbPost = await prisma.post.findUnique({
        where: { id: postId },
        include: { tags: true }
      });

      const socialPost = {
        content: dbPost?.content || content,
        mediaUrls,
        metadata: {
          title: dbPost?.title || undefined,
          tags: dbPost?.tags.map((t) => t.name) || [],
          ...(dbPost?.metadata as any || {}),
        }
      };

      // Publish via provider or mock if using a demo account
      let result;
      if (accessToken === "mock_access_token") {
        result = {
          platformPostId: `mock_${account.platform.toLowerCase()}_${Date.now()}`,
          url: account.platform === "THREADS"
            ? "https://threads.net/demo_creator/post/mock"
            : account.platform === "YOUTUBE"
            ? "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
            : `https://${account.platform.toLowerCase()}.com/demo_creator`,
        };
      } else {
        result = await provider.publish(accessToken, socialPost);
      }

      // Update with success
      await prisma.postPlatform.update({
        where: { id: postPlatformId },
        data: {
          status: "PUBLISHED",
          platformPostId: result.platformPostId,
          publishedAt: new Date(),
        },
      });

      await updateParentPostStatus(postId);

      // Notify user
      await enqueueNotification({
        userId: account.userId,
        type: "POST_PUBLISHED",
        title: "Post published!",
        body: `Your post was published to ${account.platform}`,
        channels: ["in_app"],
        data: { postPlatformId, url: result.url },
      });

      return result;
    } catch (error) {
      // Update with failure
      await prisma.postPlatform.update({
        where: { id: postPlatformId },
        data: {
          status: "FAILED",
          error: error instanceof Error ? error.message : "Unknown error",
          retryCount: { increment: 1 },
        },
      });

      await updateParentPostStatus(postId);

      // Notify user of failure
      await enqueueNotification({
        userId: account.userId,
        type: "POST_FAILED",
        title: "Post failed to publish",
        body: `Failed to publish to ${account.platform}: ${error instanceof Error ? error.message : "Unknown error"}`,
        channels: ["in_app", "email"],
      });

      throw error; // Re-throw for BullMQ retry
    }
  },
  {
    connection,
    concurrency: 5,
    limiter: { max: 10, duration: 60000 }, // 10 jobs per minute
  }
);

publishWorker.on("failed", (job, err) => {
  console.error(`[PublishWorker] Job ${job?.id} failed:`, err.message);
});
