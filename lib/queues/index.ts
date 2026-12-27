// ─── Queue Registry & Dispatcher ────────────────────────
// Serverless job dispatch via Upstash QStash with zero-hop local fallback

import { Client } from "@upstash/qstash";

// ─── Job Payload Types ──────────────────────────────────

export interface PublishJobData {
  postId: string;
  postPlatformId: string;
  accountId: string;
  content: string;
  mediaUrls?: string[];
}

export interface AnalyticsJobData {
  accountId: string;
  type: "sync_profile" | "sync_post_metrics" | "full_sync";
  postId?: string;
}

export interface AiJobData {
  type: "generate" | "sentiment" | "hashtags";
  userId: string;
  input: Record<string, unknown>;
  callbackId?: string;
}

export interface ReportJobData {
  userId: string;
  type: "weekly" | "monthly" | "custom";
  dateRange?: { start: string; end: string };
}

export interface NotificationJobData {
  userId: string;
  type: string;
  title: string;
  body?: string;
  channels: ("in_app" | "email" | "push")[];
  data?: Record<string, unknown>;
}

export type JobType = "publish" | "analytics" | "notification";

export interface JobPayloadMap {
  publish: PublishJobData;
  analytics: AnalyticsJobData;
  notification: NotificationJobData;
}

export interface EnqueueOptions {
  delayInMs?: number;
  retries?: number;
  deduplicationId?: string;
  contentBasedDeduplication?: boolean;
  timeout?: number;
  label?: string;
}

export interface EnqueueResult {
  messageId: string;
}

// ─── Configuration & Defaults ───────────────────────────

const MAX_TIMEOUT_MS = 2_147_483_647; // Node.js 32-bit signed int limit (~24.85 days)
const QSTASH_BATCH_SIZE = 100;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "0.0.0.0"]);

const DEFAULT_RETRIES: Record<JobType, number> = {
  publish: 3,
  analytics: 2,
  notification: 3,
};

interface ResolvedQueueTarget {
  baseUrl: string;
  isLocalBypass: boolean;
  urls: Record<JobType, string>;
}

let cachedTargetSignature: string | undefined;
let cachedTarget: ResolvedQueueTarget | undefined;
let cachedClientSignature: string | undefined;
let qstashClient: Client | null = null;
let workerModulePromise: Promise<typeof import("@/lib/services/worker.service")> | null = null;
let localMessageSeq = 0;

function isLoopbackUrl(rawUrl: string): boolean {
  try {
    const hostname = new URL(rawUrl).hostname.toLowerCase();
    return LOOPBACK_HOSTS.has(hostname) || hostname.endsWith(".local");
  } catch {
    return rawUrl.includes("localhost") || rawUrl.includes("127.0.0.1");
  }
}

function getQueueTarget(): ResolvedQueueTarget {
  const explicitUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "";
  const vercelUrl = process.env.VERCEL_URL || "";
  const qstashUrl = process.env.QSTASH_URL || "";
  const qstashDev = process.env.QSTASH_DEV || "";
  const signature = `${explicitUrl}|${vercelUrl}|${qstashUrl}|${qstashDev}`;

  if (cachedTarget && cachedTargetSignature === signature) {
    return cachedTarget;
  }

  let baseUrl: string;
  if (explicitUrl && !isLoopbackUrl(explicitUrl)) {
    baseUrl = explicitUrl.replace(/\/+$/, "");
  } else if (vercelUrl) {
    baseUrl = `https://${vercelUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  } else {
    baseUrl = (explicitUrl || "http://localhost:3000").replace(/\/+$/, "");
  }

  // Bypass remote QStash when destination is loopback unless a local QStash dev server is active
  const usingLocalQStashServer = qstashDev === "true" || (Boolean(qstashUrl) && isLoopbackUrl(qstashUrl));
  const isLocalBypass = isLoopbackUrl(baseUrl) && !usingLocalQStashServer;

  cachedTargetSignature = signature;
  cachedTarget = {
    baseUrl,
    isLocalBypass,
    urls: {
      publish: `${baseUrl}/api/webhooks/qstash?type=publish`,
      analytics: `${baseUrl}/api/webhooks/qstash?type=analytics`,
      notification: `${baseUrl}/api/webhooks/qstash?type=notification`,
    },
  };

  return cachedTarget;
}

function hasQStashCredentials(): boolean {
  if (process.env.QSTASH_DEV === "true") return true;
  if (process.env.QSTASH_TOKEN) return true;
  const region = process.env.QSTASH_REGION?.toUpperCase().replace(/-/g, "_");
  return Boolean(region && process.env[`${region}_QSTASH_TOKEN`] && process.env[`${region}_QSTASH_URL`]);
}

function getQStashClient(): Client {
  const clientSig = `${process.env.QSTASH_URL || ""}|${process.env.QSTASH_TOKEN || ""}|${process.env.QSTASH_REGION || ""}|${process.env.QSTASH_DEV || ""}`;
  if (!qstashClient || cachedClientSignature !== clientSig) {
    if (!hasQStashCredentials()) {
      throw new Error(
        "QStash credentials are missing. Set QSTASH_TOKEN (or QSTASH_REGION credentials) for remote job delivery."
      );
    }
    // Let QStash SDK auto-resolve QSTASH_REGION / QSTASH_URL / QSTASH_TOKEN from env
    qstashClient = new Client({ enableTelemetry: false });
    cachedClientSignature = clientSig;
  }
  return qstashClient;
}

// ─── Local In-Process Dispatch ──────────────────────────

function getWorkerService() {
  if (!workerModulePromise) {
    workerModulePromise = import("@/lib/services/worker.service").catch((err) => {
      workerModulePromise = null;
      throw err;
    });
  }
  return workerModulePromise.then((mod) => mod.WorkerService);
}

const scheduleImmediate =
  typeof setImmediate === "function"
    ? (fn: () => void) => {
        setImmediate(fn);
      }
    : (fn: () => void) => {
        queueMicrotask(fn);
      };

function scheduleLocalDelay(fn: () => void, delayMs: number): void {
  const chunk = Math.min(delayMs, MAX_TIMEOUT_MS);
  const timer = setTimeout(() => {
    const remaining = delayMs - chunk;
    if (remaining > 0) {
      scheduleLocalDelay(fn, remaining);
    } else {
      fn();
    }
  }, chunk);
  timer.unref?.();
}

async function runLocalJob<T extends JobType>(type: T, data: JobPayloadMap[T]): Promise<void> {
  try {
    const WorkerService = await getWorkerService();
    switch (type) {
      case "publish":
        await WorkerService.handlePublish(data as PublishJobData);
        break;
      case "analytics":
        await WorkerService.handleAnalytics(data as AnalyticsJobData);
        break;
      case "notification":
        await WorkerService.handleNotification(data as NotificationJobData);
        break;
    }
  } catch (error) {
    console.error(`[Queue:local] Job ${type} failed:`, error);
  }
}

function dispatchLocal<T extends JobType>(
  type: T,
  data: JobPayloadMap[T],
  delayMs: number
): EnqueueResult {
  const messageId = `local-${type}-${++localMessageSeq}`;
  const task = () => {
    void runLocalJob(type, data);
  };

  if (delayMs > 0) {
    scheduleLocalDelay(task, delayMs);
  } else {
    scheduleImmediate(task);
  }

  return { messageId };
}

// ─── Payload Normalization ──────────────────────────────

function normalizeOptions(delayOrOptions?: number | EnqueueOptions): EnqueueOptions {
  if (typeof delayOrOptions === "number") {
    return { delayInMs: delayOrOptions };
  }
  return delayOrOptions ?? {};
}

function normalizeDelayMs(delayInMs?: number): number {
  if (typeof delayInMs !== "number" || !Number.isFinite(delayInMs) || delayInMs <= 0) {
    return 0;
  }
  return Math.floor(delayInMs);
}

function buildQStashPayload<T extends JobType>(
  url: string,
  type: T,
  data: JobPayloadMap[T],
  options: EnqueueOptions
) {
  const delayMs = normalizeDelayMs(options.delayInMs);
  const delaySeconds = delayMs > 0 ? Math.ceil(delayMs / 1000) : 0;

  return {
    url,
    body: data,
    retries: options.retries ?? DEFAULT_RETRIES[type],
    ...(delaySeconds > 0 ? { delay: delaySeconds } : {}),
    ...(options.deduplicationId ? { deduplicationId: options.deduplicationId } : {}),
    ...(options.contentBasedDeduplication !== undefined
      ? { contentBasedDeduplication: options.contentBasedDeduplication }
      : {}),
    ...(options.timeout !== undefined ? { timeout: options.timeout } : {}),
    ...(options.label ? { label: options.label } : {}),
  };
}

// ─── Generic Enqueue Helpers ────────────────────────────

export async function enqueueJob<T extends JobType>(
  type: T,
  data: JobPayloadMap[T],
  options: EnqueueOptions = {}
): Promise<EnqueueResult> {
  const target = getQueueTarget();
  const delayMs = normalizeDelayMs(options.delayInMs);

  if (target.isLocalBypass) {
    return dispatchLocal(type, data, delayMs);
  }

  const client = getQStashClient();
  const res = await client.publishJSON(buildQStashPayload(target.urls[type], type, data, options));
  return { messageId: res.messageId };
}

export async function enqueueBatch<T extends JobType>(
  type: T,
  jobs: readonly { data: JobPayloadMap[T]; options?: EnqueueOptions }[]
): Promise<EnqueueResult[]> {
  if (jobs.length === 0) return [];
  if (jobs.length === 1) {
    return [await enqueueJob(type, jobs[0]!.data, jobs[0]!.options)];
  }

  const target = getQueueTarget();

  if (target.isLocalBypass) {
    return jobs.map((job) =>
      dispatchLocal(type, job.data, normalizeDelayMs(job.options?.delayInMs))
    );
  }

  const client = getQStashClient();
  const url = target.urls[type];
  const chunkPromises: Promise<EnqueueResult[]>[] = [];

  for (let i = 0; i < jobs.length; i += QSTASH_BATCH_SIZE) {
    const chunk = jobs.slice(i, i + QSTASH_BATCH_SIZE);
    // Construct fresh message objects because QStash SDK mutates message.body in place
    const payloads = chunk.map((job) =>
      buildQStashPayload(url, type, job.data, job.options ?? {})
    );
    chunkPromises.push(
      client.batchJSON(payloads).then((responses) =>
        responses.map((res) => ({ messageId: res.messageId }))
      )
    );
  }

  const settled = await Promise.all(chunkPromises);
  return settled.flat();
}

// ─── Typed Queue API ────────────────────────────────────

export function enqueuePublish(
  data: PublishJobData,
  delayOrOptions?: number | EnqueueOptions
): Promise<EnqueueResult> {
  return enqueueJob("publish", data, normalizeOptions(delayOrOptions));
}

export function enqueuePublishBatch(
  jobs: readonly PublishJobData[],
  delayOrOptions?: number | EnqueueOptions
): Promise<EnqueueResult[]> {
  const options = normalizeOptions(delayOrOptions);
  return enqueueBatch(
    "publish",
    jobs.map((data) => ({ data, options }))
  );
}

export function enqueueAnalytics(
  data: AnalyticsJobData,
  options?: EnqueueOptions
): Promise<EnqueueResult> {
  return enqueueJob("analytics", data, options);
}

export function enqueueNotification(
  data: NotificationJobData,
  options?: EnqueueOptions
): Promise<EnqueueResult> {
  return enqueueJob("notification", data, options);
}
