// ─── Rate Limiter ───────────────────────────────────────
// Redis-backed sliding window rate limiter

import { redis } from "@/lib/redis";
import { RateLimitError } from "@/lib/utils/errors";

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export async function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): Promise<RateLimitResult> {
  const key = `rl:${identifier}`;
  const now = Date.now();
  const windowStart = now - config.windowMs;

  // Use Redis pipeline for atomic sliding window
  const pipeline = redis.multi();
  pipeline.zremrangebyscore(key, 0, windowStart); // Remove expired entries
  pipeline.zcard(key);                             // Count current entries
  pipeline.zadd(key, now, `${now}:${Math.random()}`); // Add this request
  pipeline.pexpire(key, config.windowMs);          // Set TTL

  const results = await pipeline.exec();
  const currentCount = (results?.[1]?.[1] as number) ?? 0;

  const allowed = currentCount < config.maxRequests;
  const remaining = Math.max(0, config.maxRequests - currentCount - 1);
  const resetAt = now + config.windowMs;

  if (!allowed) {
    // Remove the entry we just added since we're rejecting
    await redis.zremrangebyscore(key, now, now);
  }

  return { allowed, remaining, resetAt };
}

export async function enforceRateLimit(
  identifier: string,
  config: RateLimitConfig
): Promise<void> {
  const result = await checkRateLimit(identifier, config);
  if (!result.allowed) {
    const retryAfter = Math.ceil((result.resetAt - Date.now()) / 1000);
    throw new RateLimitError(retryAfter);
  }
}
