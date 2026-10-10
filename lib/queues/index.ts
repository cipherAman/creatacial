// ─── Queue Definitions ──────────────────────────────────
// Central BullMQ queue registry with typed job data

import { Client } from "@upstash/qstash";

const qstash = new Client({
  token: process.env.QSTASH_TOKEN || "mock-token",
});

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000";

// ─── Publish Queue ──────────────────────────────────────

export interface PublishJobData {
  postId: string;
  postPlatformId: string;
  accountId: string;
  content: string;
  mediaUrls?: string[];
}

// ─── Analytics Queue ────────────────────────────────────

export interface AnalyticsJobData {
  accountId: string;
  type: "sync_profile" | "sync_post_metrics" | "full_sync";
  postId?: string;
}

// ─── AI Queue ───────────────────────────────────────────

export interface AiJobData {
  type: "generate" | "sentiment" | "hashtags";
  userId: string;
  input: Record<string, unknown>;
  callbackId?: string;
}

// ─── Report Queue ───────────────────────────────────────

export interface ReportJobData {
  userId: string;
  type: "weekly" | "monthly" | "custom";
  dateRange?: { start: string; end: string };
}

// ─── Notification Queue ─────────────────────────────────

export interface NotificationJobData {
  userId: string;
  type: string;
  title: string;
  body?: string;
  channels: ("in_app" | "email" | "push")[];
  data?: Record<string, unknown>;
}

// ─── Helper: Add jobs with QStash ───────────────────────

export async function enqueuePublish(data: PublishJobData, delayInMs?: number) {
  const url = `${APP_URL}/api/webhooks/qstash?type=publish`;
  if (APP_URL.includes("localhost")) {
    console.log(`[QStash Bypass] Enqueueing publish locally (delay: ${delayInMs || 0}ms)`);
    setTimeout(() => fetch(url, { method: "POST", body: JSON.stringify(data) }).catch(console.error), delayInMs || 0);
    return { messageId: "local-mock-id" };
  }
  return qstash.publishJSON({
    url,
    body: data,
    delay: delayInMs ? Math.floor(delayInMs / 1000) : 0,
    retries: 3,
  });
}

export async function enqueueAnalytics(data: AnalyticsJobData) {
  const url = `${APP_URL}/api/webhooks/qstash?type=analytics`;
  if (APP_URL.includes("localhost")) {
    console.log(`[QStash Bypass] Enqueueing analytics locally`);
    setTimeout(() => fetch(url, { method: "POST", body: JSON.stringify(data) }).catch(console.error), 0);
    return { messageId: "local-mock-id" };
  }
  return qstash.publishJSON({
    url,
    body: data,
    retries: 2,
  });
}

export async function enqueueNotification(data: NotificationJobData) {
  const url = `${APP_URL}/api/webhooks/qstash?type=notification`;
  if (APP_URL.includes("localhost")) {
    console.log(`[QStash Bypass] Enqueueing notification locally`);
    setTimeout(() => fetch(url, { method: "POST", body: JSON.stringify(data) }).catch(console.error), 0);
    return { messageId: "local-mock-id" };
  }
  return qstash.publishJSON({
    url,
    body: data,
    retries: 3,
  });
}
