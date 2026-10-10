// ─── Redis Client Singleton ─────────────────────────────
// Used for caching, rate limiting, and BullMQ backing store
// Uses ioredis — the officially recommended Redis client for BullMQ

import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

function createRedisClient(): Redis {
  const client = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
    maxRetriesPerRequest: null, // Required for BullMQ compatibility
    enableReadyCheck: false,
    lazyConnect: true,          // Don't connect until the first command is sent (fixes build-time ENOTFOUND)
    retryStrategy: (times) => Math.min(times * 200, 5000),
  });

  client.on("error", (err) => {
    console.error("[Redis] Connection error:", err.message);
  });

  client.on("connect", () => {
    console.log("[Redis] Connected");
  });

  return client;
}

export const redis = globalForRedis.redis ?? createRedisClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}

// ─── Cache Helpers ──────────────────────────────────────

export async function cacheGet<T>(key: string): Promise<T | null> {
  const data = await redis.get(key);
  if (!data) return null;
  try {
    return JSON.parse(data) as T;
  } catch {
    return null;
  }
}

export async function cacheSet(
  key: string,
  value: unknown,
  ttlSeconds: number = 300
): Promise<void> {
  await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
}

export async function cacheDel(key: string): Promise<void> {
  await redis.del(key);
}

export async function cacheDelPattern(pattern: string): Promise<void> {
  // Use SCAN instead of KEYS to avoid blocking the Redis event loop
  const stream = redis.scanStream({ match: pattern, count: 100 });
  const pipeline = redis.pipeline();
  let hasKeys = false;

  await new Promise<void>((resolve, reject) => {
    stream.on("data", (keys: string[]) => {
      for (const key of keys) {
        pipeline.del(key);
        hasKeys = true;
      }
    });
    stream.on("end", () => resolve());
    stream.on("error", reject);
  });

  if (hasKeys) {
    await pipeline.exec();
  }
}
