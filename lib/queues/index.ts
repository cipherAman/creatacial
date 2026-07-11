// ─── Queue Definitions ──────────────────────────────────
// Central BullMQ queue registry with typed job data

import { Queue } from "bullmq";
import { QUEUES } from "@/lib/constants";

import IORedis from "ioredis";

const connection = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: null,
}) as any;

// ─── Publish Queue ──────────────────────────────────────

export interface PublishJobData {
  postId: string;
  postPlatformId: string;
  accountId: string;
  content: string;
  mediaUrls?: string[];
}

export const publishQueue = new Queue<PublishJobData, any, string>(QUEUES.PUBLISH, { connection });

// ─── Analytics Queue ────────────────────────────────────

export interface AnalyticsJobData {
  accountId: string;
  type: "sync_profile" | "sync_post_metrics" | "full_sync";
  postId?: string;
}

export const analyticsQueue = new Queue<AnalyticsJobData, any, string>(QUEUES.ANALYTICS, { connection });

// ─── AI Queue ───────────────────────────────────────────

export interface AiJobData {
  type: "generate" | "sentiment" | "hashtags";
  userId: string;
  input: Record<string, unknown>;
  callbackId?: string;
}

export const aiQueue = new Queue<AiJobData, any, string>(QUEUES.AI, { connection });

// ─── Report Queue ───────────────────────────────────────

export interface ReportJobData {
  userId: string;
  type: "weekly" | "monthly" | "custom";
  dateRange?: { start: string; end: string };
}

export const reportQueue = new Queue<ReportJobData, any, string>(QUEUES.REPORT, { connection });

// ─── Notification Queue ─────────────────────────────────

export interface NotificationJobData {
  userId: string;
  type: string;
  title: string;
  body?: string;
  channels: ("in_app" | "email" | "push")[];
  data?: Record<string, unknown>;
}

export const notificationQueue = new Queue<NotificationJobData, any, string>(QUEUES.NOTIFICATION, { connection });

// ─── Helper: Add jobs with standard options ─────────────

export async function enqueuePublish(data: PublishJobData, delay?: number) {
  return publishQueue.add("publish", data, {
    delay,
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: { count: 1000 },
    removeOnFail: { count: 5000 },
  });
}

export async function enqueueAnalytics(data: AnalyticsJobData) {
  return analyticsQueue.add("sync", data, {
    attempts: 2,
    backoff: { type: "fixed", delay: 10000 },
    removeOnComplete: { count: 500 },
  });
}

export async function enqueueNotification(data: NotificationJobData) {
  return notificationQueue.add("notify", data, {
    attempts: 3,
    removeOnComplete: { count: 1000 },
  });
}
