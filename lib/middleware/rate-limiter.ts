// ─── Rate Limiter ───────────────────────────────────────
// Redis-backed sliding window rate limiter

import { randomUUID } from "crypto";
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
  const member = `${now}:${randomUUID()}`;

  const pipeline = redis.multi();
  pipeline.zremrangebyscore(key, 0, windowStart);
  pipeline.zcard(key);
  pipeline.zadd(key, now, member);
  pipeline.pexpire(key, config.windowMs);

  const results = await pipeline.exec();
  const zcardTuple = results?.[1];
  if (zcardTuple?.[0]) {
    throw zcardTuple[0];
  }
  const currentCount = (zcardTuple?.[1] as number) ?? 0;

  const allowed = currentCount < config.maxRequests;
  const remaining = Math.max(0, config.maxRequests - currentCount - 1);
  const resetAt = now + config.windowMs;

  if (!allowed) {
    // Remove only this request's unique member so concurrent same-ms entries stay intact
    await redis.zrem(key, member);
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
