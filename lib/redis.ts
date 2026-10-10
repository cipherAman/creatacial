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
  try {
    const data = await Promise.race([
      redis.get(key),
      new Promise<null>((_, reject) => setTimeout(() => reject(new Error("Redis timeout")), 1000))
    ]);
    if (!data) return null;
    return JSON.parse(data as string) as T;
  } catch (err: any) {
    console.warn(`[Redis] cacheGet timeout/error for ${key}:`, err.message);
    return null;
  }
}

export async function cacheSet(
  key: string,
  value: unknown,
  ttlSeconds: number = 300
): Promise<void> {
  try {
    await Promise.race([
      redis.set(key, JSON.stringify(value), "EX", ttlSeconds),
      new Promise<void>((_, reject) => setTimeout(() => reject(new Error("Redis timeout")), 1000))
    ]);
  } catch (err: any) {
    console.warn(`[Redis] cacheSet timeout/error for ${key}:`, err.message);
  }
}

export async function cacheDel(key: string): Promise<void> {
  try {
    await Promise.race([
      redis.del(key),
      new Promise<void>((_, reject) => setTimeout(() => reject(new Error("Redis timeout")), 1000))
    ]);
  } catch (err: any) {
    console.warn(`[Redis] cacheDel timeout/error for ${key}:`, err.message);
  }
}

export async function cacheDelPattern(pattern: string): Promise<void> {
  try {
    await Promise.race([
      (async () => {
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
      })(),
      new Promise<void>((_, reject) => setTimeout(() => reject(new Error("Redis timeout")), 2000))
    ]);
  } catch (err: any) {
    console.warn(`[Redis] cacheDelPattern timeout/error for ${pattern}:`, err.message);
  }
}
