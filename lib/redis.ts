// ─── Redis Client Singleton ─────────────────────────────
// Used for caching and rate limiting

import Redis from "ioredis";

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

function createRedisClient(): Redis {
  const client = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
    maxRetriesPerRequest: 1,
    enableReadyCheck: false,
    lazyConnect: true,
    connectTimeout: 1500,
    commandTimeout: 1500,
    retryStrategy: (times) => (times > 5 ? null : Math.min(times * 200, 2000)),
  });

  client.on("error", (err) => {
    console.error("[Redis] Connection error:", err.message);
  });

  return client;
}

export const redis = globalForRedis.redis ?? createRedisClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}

// ─── Timeout Helper ─────────────────────────────────────

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  onTimeout?: () => void
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          onTimeout?.();
          reject(new Error("Redis timeout"));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ─── Cache Helpers ──────────────────────────────────────

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const data = await withTimeout(redis.get(key), 1000);
    if (!data) return null;
    return JSON.parse(data) as T;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Redis] cacheGet timeout/error for ${key}:`, msg);
    return null;
  }
}

export async function cacheSet(
  key: string,
  value: unknown,
  ttlSeconds: number = 300
): Promise<void> {
  try {
    await withTimeout(
      redis.set(key, JSON.stringify(value), "EX", ttlSeconds),
      1000
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Redis] cacheSet timeout/error for ${key}:`, msg);
  }
}

export async function cacheDel(key: string, ...others: string[]): Promise<void> {
  try {
    await withTimeout(redis.del(key, ...others), 1000);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Redis] cacheDel timeout/error for ${key}:`, msg);
  }
}

export async function cacheDelPattern(pattern: string): Promise<void> {
  let stream: ReturnType<Redis["scanStream"]> | undefined;
  try {
    await withTimeout(
      (async () => {
        stream = redis.scanStream({ match: pattern, count: 100 });
        const pipeline = redis.pipeline();
        let hasKeys = false;

        await new Promise<void>((resolve, reject) => {
          stream!.on("data", (keys: string[]) => {
            for (const key of keys) {
              pipeline.del(key);
              hasKeys = true;
            }
          });
          stream!.on("end", () => resolve());
          stream!.on("error", reject);
        });

        if (hasKeys) {
          await pipeline.exec();
        }
      })(),
      2000,
      () => {
        stream?.destroy();
      }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Redis] cacheDelPattern timeout/error for ${pattern}:`, msg);
  }
}
