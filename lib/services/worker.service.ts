import { prisma } from "@/lib/prisma";
import { SocialService } from "@/lib/services/social.service";
import { AnalyticsService } from "@/lib/services/analytics.service";
import { NotificationService } from "@/lib/services/notification.service";
import { EmailService } from "@/lib/services/email.service";
import { getProvider } from "@/lib/providers";
import { enqueueNotification } from "@/lib/queues";
import type { PublishJobData, AnalyticsJobData, NotificationJobData } from "@/lib/queues";
import type { NotificationType } from "@/generated/prisma/client";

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

export class WorkerService {
  static async handlePublish(data: PublishJobData) {
    const { postId, postPlatformId, accountId, content, mediaUrls } = data;

    const account = await prisma.socialAccount.findUnique({
      where: { id: accountId },
      select: { platform: true, userId: true },
    });
    if (!account) throw new Error(`Account ${accountId} not found`);

    await prisma.postPlatform.update({
      where: { id: postPlatformId },
      data: { status: "PUBLISHING" },
    });

    await prisma.post.update({
      where: { id: postId },
      data: { status: "PUBLISHING" },
    });

    try {
      const accessToken = await SocialService.getAccessToken(accountId);
      const provider = getProvider(account.platform);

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

      await prisma.postPlatform.update({
        where: { id: postPlatformId },
        data: {
          status: "PUBLISHED",
          platformPostId: result.platformPostId,
          publishedAt: new Date(),
        },
      });

      await updateParentPostStatus(postId);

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
      await prisma.postPlatform.update({
        where: { id: postPlatformId },
        data: {
          status: "FAILED",
          error: error instanceof Error ? error.message : "Unknown error",
          retryCount: { increment: 1 },
        },
      });

      await updateParentPostStatus(postId);

      await enqueueNotification({
        userId: account.userId,
        type: "POST_FAILED",
        title: "Post failed to publish",
        body: `Failed to publish to ${account.platform}: ${error instanceof Error ? error.message : "Unknown error"}`,
        channels: ["in_app", "email"],
      });

      throw error; 
    }
  }

  static async handleAnalytics(data: AnalyticsJobData) {
    const { accountId, type } = data;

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
    }
  }

  static async handleNotification(data: NotificationJobData) {
    const { userId, type, title, body, channels, data: payloadData } = data;

    for (const channel of channels) {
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
              await EmailService.sendEmail({
                to: user.email,
                subject: title,
                html: `
                  <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1f2937;">
                    <h2 style="color: #6366f1;">${title}</h2>
                    <p>${body || ""}</p>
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
    }
  }
}
