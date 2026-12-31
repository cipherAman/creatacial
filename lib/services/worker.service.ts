import { prisma } from "@/lib/prisma";
import { SocialService } from "@/lib/services/social.service";
import { AnalyticsService } from "@/lib/services/analytics.service";
import { NotificationService } from "@/lib/services/notification.service";
import { EmailService } from "@/lib/services/email.service";
import { getProvider } from "@/lib/providers";
import { enqueueNotification } from "@/lib/queues";
import { NotFoundError } from "@/lib/utils/errors";
import type { PublishJobData, AnalyticsJobData, NotificationJobData } from "@/lib/queues";
import type { NotificationType } from "@/generated/prisma/client";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function updateParentPostStatus(postId: string) {
  const platforms = await prisma.postPlatform.findMany({
    where: { postId },
    select: { status: true },
  });

  if (platforms.length === 0) return;

  const statuses = platforms.map((p) => p.status);
  const allFinished = statuses.every(
    (s) => s === "PUBLISHED" || s === "FAILED" || s === "CANCELLED"
  );

  if (allFinished) {
    const allCancelled = statuses.every((s) => s === "CANCELLED");
    const anyFailed = statuses.some((s) => s === "FAILED");
    const anyPublished = statuses.some((s) => s === "PUBLISHED");

    await prisma.post.update({
      where: { id: postId },
      data: {
        status: allCancelled ? "CANCELLED" : anyFailed ? "FAILED" : "PUBLISHED",
        publishedAt: anyPublished ? new Date() : null,
      },
    });
  } else if (statuses.some((s) => s === "PUBLISHING")) {
    await prisma.post.updateMany({
      where: { id: postId, status: { not: "PUBLISHING" } },
      data: { status: "PUBLISHING" },
    });
  }
}

export class WorkerService {
  static async handlePublish(data: PublishJobData) {
    const { postId, postPlatformId, accountId, content, mediaUrls } = data;

    const [account, postPlatform] = await Promise.all([
      prisma.socialAccount.findUnique({
        where: { id: accountId },
        select: { platform: true, userId: true },
      }),
      prisma.postPlatform.findUnique({
        where: { id: postPlatformId },
        select: { status: true, platformContent: true },
      }),
    ]);

    if (!account) throw new NotFoundError("Social Account", accountId);
    if (!postPlatform) throw new NotFoundError("PostPlatform", postPlatformId);

    // Skip already-published or cancelled platform targets (idempotent on QStash retries)
    if (postPlatform.status === "PUBLISHED" || postPlatform.status === "CANCELLED") {
      return null;
    }

    const [platformUpdateRes, postUpdateRes, tokenRes] = await Promise.allSettled([
      prisma.postPlatform.update({
        where: { id: postPlatformId },
        data: { status: "PUBLISHING" },
      }),
      prisma.post.update({
        where: { id: postId },
        data: { status: "PUBLISHING" },
        select: {
          content: true,
          title: true,
          metadata: true,
          tags: { select: { name: true } },
        },
      }),
      SocialService.getAccessToken(accountId),
    ]);

    try {
      if (platformUpdateRes.status === "rejected") throw platformUpdateRes.reason;
      if (postUpdateRes.status === "rejected") throw postUpdateRes.reason;
      if (tokenRes.status === "rejected") throw tokenRes.reason;

      const dbPost = postUpdateRes.value;
      const accessToken = tokenRes.value;
      const provider = getProvider(account.platform);

      const socialPost = {
        content: postPlatform.platformContent || dbPost.content || content,
        mediaUrls,
        metadata: {
          title: dbPost.title || undefined,
          tags: dbPost.tags.map((t) => t.name),
          ...((dbPost.metadata as Record<string, unknown> | null) || {}),
        },
      };

      const result =
        accessToken === "mock_access_token"
          ? {
              platformPostId: `mock_${account.platform.toLowerCase()}_${Date.now()}`,
              url:
                account.platform === "THREADS"
                  ? "https://threads.net/demo_creator/post/mock"
                  : account.platform === "YOUTUBE"
                    ? "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
                    : `https://${account.platform.toLowerCase()}.com/demo_creator`,
            }
          : await provider.publish(accessToken, socialPost);

      await prisma.postPlatform.update({
        where: { id: postPlatformId },
        data: {
          status: "PUBLISHED",
          platformPostId: result.platformPostId,
          publishedAt: new Date(),
        },
      });

      await Promise.all([
        updateParentPostStatus(postId),
        enqueueNotification({
          userId: account.userId,
          type: "POST_PUBLISHED",
          title: "Post published!",
          body: `Your post was published to ${account.platform}`,
          channels: ["in_app"],
          data: { postPlatformId, url: result.url },
        }).catch((err) => {
          console.error(`[Worker] Failed to enqueue publish notification for ${postPlatformId}:`, err);
        }),
      ]);

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      await Promise.allSettled([
        prisma.postPlatform
          .update({
            where: { id: postPlatformId },
            data: {
              status: "FAILED",
              error: errorMessage,
              retryCount: { increment: 1 },
            },
          })
          .then(() => updateParentPostStatus(postId)),
        enqueueNotification({
          userId: account.userId,
          type: "POST_FAILED",
          title: "Post failed to publish",
          body: `Failed to publish to ${account.platform}: ${errorMessage}`,
          channels: ["in_app", "email"],
        }).catch((err) => {
          console.error(`[Worker] Failed to enqueue failure notification for ${postPlatformId}:`, err);
        }),
      ]);

      throw error;
    } finally {
      await AnalyticsService.invalidatePosts(account.userId, [accountId]);
    }
  }

  static async handleAnalytics(data: AnalyticsJobData) {
    const { accountId, type } = data;

    const [account, accessToken] = await Promise.all([
      prisma.socialAccount.findUnique({
        where: { id: accountId },
        select: { platform: true, userId: true },
      }),
      SocialService.getAccessToken(accountId),
    ]);
    if (!account) throw new NotFoundError("Social Account", accountId);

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

    if (type === "sync_post_metrics" && data.postId) {
      const metrics = isMock
        ? {
            likes: 42,
            comments: 7,
            shares: 3,
            reach: 345,
            impressions: 480,
          }
        : await provider.getPostMetrics(accessToken, data.postId);
      await prisma.postPlatform.updateMany({
        where: { accountId, platformPostId: data.postId },
        data: { metrics: metrics as object },
      });
      await AnalyticsService.invalidatePosts(account.userId, [accountId]);
    }
  }

  static async handleNotification(data: NotificationJobData) {
    const { userId, type, title, body, channels, data: payloadData } = data;
    const uniqueChannels = Array.from(new Set(channels));

    await Promise.all(
      uniqueChannels.map(async (channel) => {
        switch (channel) {
          case "in_app":
            await NotificationService.create({
              userId,
              type: type as NotificationType,
              title,
              body,
              data: payloadData,
            });
            break;
          case "email":
            try {
              const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { email: true },
              });
              if (user?.email) {
                const safeTitle = escapeHtml(title);
                const safeBody = body ? escapeHtml(body) : "";
                await EmailService.sendEmail({
                  to: user.email,
                  subject: title,
                  html: `
                  <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1f2937;">
                    <h2 style="color: #6366f1;">${safeTitle}</h2>
                    <p>${safeBody}</p>
                    <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;" />
                    <p style="font-size: 12px; color: #6b7280;">You received this notification because of your settings on Creatacial.</p>
                  </div>
                `,
                  text: body || title,
                });
              }
            } catch (err) {
              console.error(`Failed to send email to ${userId}:`, err);
            }
            break;
          case "push":
            console.log(`Push to ${userId}: ${title}`);
            break;
        }
      })
    );
  }
}
