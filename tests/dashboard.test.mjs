import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { graphql } from "graphql";
import { createJiti } from "jiti";
import pg from "pg";

test("dashboard analytics on PostgreSQL", async (t) => {
  const db = new PGlite();
  const pool = new pg.Pool();
  globalThis.pgPool = pool;
  t.after(async () => {
    await pool.end();
    await db.close();
  });

  const ddl = execFileSync(
    process.execPath,
    [
      "node_modules/prisma/build/index.js",
      "migrate",
      "diff",
      "--from-empty",
      "--to-schema",
      "prisma/schema.prisma",
      "--script",
    ],
    { encoding: "utf8", env: { ...process.env, CHECKPOINT_DISABLE: "1" } }
  );
  await db.exec(ddl);
  await db.exec(`
    INSERT INTO "User" (id,email,"updatedAt") VALUES
      ('owner','a@example.com',now()), ('other','b@example.com',now()), ('empty','c@example.com',now());
    INSERT INTO "SocialAccount" (id,"userId",platform,"platformId",username,"accessToken","isActive","updatedAt")
      SELECT 'a'||i, CASE WHEN i=12 THEN 'other' ELSE 'owner' END, 'THREADS', i, 'test', 'unused', i!=11, now()
      FROM generate_series(1,12) i;
    INSERT INTO "AnalyticsSnapshot" (id,"accountId",date,followers,engagement,reach,impressions)
      SELECT i||'-'||d,'a'||i, (now() AT TIME ZONE 'UTC')::date-d, 400-d, 1.5, 200, 500
      FROM generate_series(1,12) i, generate_series(0,364) d;
    INSERT INTO "Post" (id,"userId",content,status,"updatedAt") VALUES
      ('p1','owner','one','SCHEDULED',now()), ('p2','owner','two','DRAFT',now()),
      ('p3','other','three','SCHEDULED',now()), ('p4','empty','four','DRAFT',now());
    ANALYZE;
  `);

  const cache = new Map();
  globalThis.redis = {
    get: async (key) => cache.get(key),
    set: async (key, value) => cache.set(key, value),
    del: async (...keys) => keys.forEach((key) => cache.delete(key)),
  };
  const jiti = createJiti(import.meta.url, { alias: { "@": process.cwd() } });
  const { schema } = jiti("../graphql/schema.ts");
  const reads = [];
  pool.query = async ({ text, values, rowMode, types }) => {
    const parsers = Object.fromEntries(
      Object.values(pg.types.builtins).map((oid) => [
        oid,
        types.getTypeParser(oid, "text"),
      ])
    );
    const result = await db.query(text, values, { rowMode, parsers });
    reads.push(result.rows.length);
    return result;
  };
  async function run(source, id = "owner") {
    reads.length = 0;
    const result = await graphql({
      schema,
      source,
      contextValue: { auth: { user: { id } } },
    });
    assert.ifError(result.errors?.[0]);
    return result.data;
  }

  const overview = `{
    dashboardStats { totalFollowers totalEngagement totalReach totalImpressions followerGrowth accountCount postCount scheduledCount }
    socialAccounts { id postCount }
    followerTimeSeries(days: 30) { date value }
  }`;
  const data = await run(overview);
  assert.equal(reads.length, 3);
  assert.equal(
    reads.reduce((sum, rows) => sum + rows, 0),
    41
  );
  assert.deepEqual(
    { ...data.dashboardStats },
    {
      totalFollowers: 4000,
      totalEngagement: 15,
      totalReach: 2000,
      totalImpressions: 5000,
      followerGrowth: (70 / 3930) * 100,
      accountCount: 10,
      postCount: 2,
      scheduledCount: 1,
    }
  );
  assert.equal(data.followerTimeSeries.length, 30);
  assert.equal(data.followerTimeSeries[0].value, 3710);
  assert.equal(data.followerTimeSeries.at(-1).value, 4000);

  assert.deepEqual(await run(overview), data);
  assert.equal(reads.length, 0);
  const week = await run("{ followerTimeSeries(days: 7) { date value } }");
  assert.deepEqual(week.followerTimeSeries, data.followerTimeSeries.slice(-7));
  assert.equal(reads.length, 0);

  const metrics = await run(`{
    performanceTimeSeries(days: 7) { date followers engagement reach impressions }
  }`);
  assert.equal(reads.length, 0);
  assert.equal(metrics.performanceTimeSeries.length, 7);
  assert.deepEqual(
    { ...metrics.performanceTimeSeries.at(-1) },
    {
      date: data.followerTimeSeries.at(-1).date,
      followers: 4000,
      engagement: 15,
      reach: 2000,
      impressions: 5000,
    }
  );

  const accounts = await run(`{
    socialAccounts { id ...Count duplicate: followers }
  } fragment Count on SocialAccount { count: followers }`);
  assert.deepEqual(reads, [10]);
  assert.ok(
    accounts.socialAccounts.every((a) => a.count === 400 && a.duplicate === 400)
  );

  const empty = await run(overview, "empty");
  assert.equal(empty.dashboardStats.accountCount, 0);
  assert.equal(empty.dashboardStats.totalFollowers, 0);
  assert.equal(empty.dashboardStats.postCount, 1);
  assert.deepEqual(empty.followerTimeSeries, []);

  const detail = (days) => `{ accountAnalytics(accountId:"a1", days:${days}) {
    followers timeSeries { date value }
  } }`;
  assert.equal((await run(detail(30), "other")).accountAnalytics, null);
  const month = (await run(detail(30))).accountAnalytics;
  assert.equal(month.timeSeries.length, 30);
  assert.deepEqual(
    (await run(detail(13))).accountAnalytics.timeSeries,
    month.timeSeries.slice(-13)
  );
  assert.equal(reads.length, 0);

  const { AnalyticsService } = jiti("../lib/services/analytics.service.ts");
  await AnalyticsService.saveSnapshot("a1", {
    followers: 500,
    following: 0,
    totalPosts: 0,
    engagement: 1.5,
    reach: 200,
    impressions: 500,
  });
  const synced = await run(overview);
  assert.equal(synced.dashboardStats.totalFollowers, 4100);
  assert.equal(synced.followerTimeSeries.at(-1).value, 4100);
  assert.equal((await run(detail(13))).accountAnalytics.followers, 500);

  await run('mutation { deletePost(id:"p1") }');
  const deleted = await run(overview);
  assert.equal(deleted.dashboardStats.scheduledCount, 0);
  assert.equal(deleted.dashboardStats.postCount, 1);
  assert.deepEqual(deleted.followerTimeSeries, synced.followerTimeSeries);

  await run('mutation { disconnectSocialAccount(accountId:"a1") }');
  const disconnected = await run(overview);
  assert.equal(disconnected.dashboardStats.totalFollowers, 3600);
  assert.equal(disconnected.followerTimeSeries.at(-1).value, 3600);
  assert.equal(disconnected.socialAccounts.length, 9);
  assert.equal((await run(detail(13))).accountAnalytics, null);
});

test("sparse charts use UTC calendar dates and clamp ranges to 1–365 days", () => {
  const jiti = createJiti(import.meta.url);
  const { analyticsRange, filterSeries } = jiti("../lib/analytics-range.ts");
  const now = new Date("2026-03-01T00:15:00+05:30");
  const { start, end } = analyticsRange(7, now);
  assert.equal(end.toISOString(), "2026-02-28T00:00:00.000Z");
  assert.equal(start.toISOString(), "2026-02-22T00:00:00.000Z");
  assert.deepEqual(analyticsRange(0, now).start, end);
  assert.equal(
    analyticsRange(999, now).start.toISOString(),
    "2025-03-01T00:00:00.000Z"
  );
  const points = ["2026-02-20", "2026-02-22", "2026-02-27"].map((date) => ({
    date,
  }));
  assert.deepEqual(filterSeries(points, start), points.slice(1));
});
