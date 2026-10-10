// ─── Prisma Client Singleton ────────────────────────────
// Ensures a single Prisma client instance across hot reloads

import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const connectionString = `${process.env.DATABASE_URL}`;

// ─── Pool Singleton ─────────────────────────────────────
// Prevents creating new pg Pools on every hot-reload / serverless cold start
const globalForPg = globalThis as unknown as { pgPool: Pool | undefined };

const pool =
  globalForPg.pgPool ??
  new Pool({
    connectionString,
    max: 10,                         // Maximum connections in pool
    idleTimeoutMillis: 30_000,       // Release idle clients after 30s
    connectionTimeoutMillis: 10_000,  // Abort if connection takes >10s
  });

if (process.env.NODE_ENV !== "production") {
  globalForPg.pgPool = pool;
}

const adapter = new PrismaPg(pool);

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
