// ─── Notification Worker ────────────────────────────────

import { Worker } from "bullmq";
import { QUEUES } from "@/lib/constants";
import { NotificationService } from "@/lib/services/notification.service";
import { EmailService } from "@/lib/services/email.service";
import { prisma } from "@/lib/prisma";
import type { NotificationJobData } from "@/lib/queues";
import type { NotificationType } from "@/generated/prisma/client";

import IORedis from "ioredis";

const connection = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: null,
}) as any;

export const notificationWorker = new Worker<NotificationJobData>(
  QUEUES.NOTIFICATION,
  async (job) => {
    const { userId, type, title, body, channels, data } = job.data;

    for (const channel of channels) {
      switch (channel) {
        case "in_app":
          await NotificationService.create({
            userId,
            type: type as NotificationType,
            title,
            body,
            data,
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
            console.error(`[NotificationWorker] Failed to send email to ${userId}:`, err);
          }
          break;
        case "push":
          // TODO: integrate push notifications
          console.log(`[NotifyWorker] Push to ${userId}: ${title}`);
          break;
      }
    }
  },
  { connection, concurrency: 10 }
);

notificationWorker.on("failed", (job, err) => {
  console.error(`[NotificationWorker] Job ${job?.id} failed:`, err.message);
});
