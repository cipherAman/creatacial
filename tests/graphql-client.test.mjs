import assert from "node:assert/strict";
import { test } from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url);
const { gql } = jiti("../lib/graphql-client.ts");
const query = "query { me { id } }";

test("permanent GraphQL errors and HTTP client errors only send one request", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch");
  for (const [code, status] of [
    ["FORBIDDEN", 200],
    ["RATE_LIMITED", 200],
    ["VALIDATION_ERROR", 200],
    ["NOT_FOUND", 404],
  ]) {
    fetch.mock.mockImplementation(async () =>
      Response.json(
        { errors: [{ message: "Denied", extensions: { code } }] },
        { status }
      )
    );
    await assert.rejects(gql(query), /Denied/);
    assert.equal(fetch.mock.callCount(), 1);
    fetch.mock.resetCalls();
  }
  fetch.mock.mockImplementation(
    async () => new Response("Too many requests", { status: 429 })
  );
  await assert.rejects(gql(query), /429/);
  assert.equal(fetch.mock.callCount(), 1);
});

test("mutations never retry after a network failure, even with leading comments", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("Offline");
  });
  await assert.rejects(gql("# publish\nmutation { publish }"), /Offline/);
  assert.equal(fetch.mock.callCount(), 1);
});

test("queries recover from temporary server failures", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { data: { me: { id: "1" } } },
      { headers: { "Content-Type": "application/graphql-response+json" } }
    )
  );
  fetch.mock.mockImplementationOnce(
    async () => new Response("Unavailable", { status: 503 })
  );
  assert.deepEqual(await gql(query), { me: { id: "1" } });
  assert.equal(fetch.mock.callCount(), 2);
});

test("abort during retry backoff prevents the next request", async (t) => {
  const controller = new AbortController();
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("Unavailable", { status: 503 })
  );
  const pending = gql(query, undefined, { signal: controller.signal });
  await new Promise((resolve) => setImmediate(resolve));
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(fetch.mock.callCount(), 1);
});
