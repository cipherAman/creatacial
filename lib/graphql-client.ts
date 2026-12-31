// ─── GraphQL Client Utility ─────────────────────────────
// Lightweight fetch-based GraphQL client for use in Server and Client components.
// Handles timeouts, safe retries for idempotent queries, and AbortSignal forwarding.

type GraphQLVariables = Record<string, unknown>;

interface GraphQLResponse<T = unknown> {
  data?: T;
  errors?: Array<{
    message: string;
    path?: string[];
    extensions?: {
      code?: string;
      statusCode?: number;
      fields?: Record<string, string>;
    };
  }>;
}

export interface GqlRequestOptions {
  token?: string | null;
  signal?: AbortSignal;
}

const REQUEST_TIMEOUT_MS = 15_000;
const MAX_QUERY_RETRIES = 2;
const RETRY_BASE_MS = 500;

const NON_RETRYABLE_CODES = new Set([
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "VALIDATION_ERROR",
  "NOT_FOUND",
  "CONFLICT",
  "LIMIT_EXCEEDED",
  "RATE_LIMITED",
  "GRAPHQL_VALIDATION_FAILED",
  "GRAPHQL_PARSE_FAILED",
]);

function resolveToken(
  explicitToken?: string | null
): string | null | undefined {
  if (explicitToken) return explicitToken;
  if (typeof window === "undefined") return explicitToken;

  let active = localStorage.getItem("session_token");
  if (!active) {
    const match = document.cookie.match(/(?:^|; )session_token=([^;]*)/);
    if (match?.[1]) {
      try {
        active = decodeURIComponent(match[1]);
      } catch {
        active = match[1];
      }
    } else {
      const betterMatch = document.cookie.match(
        /(?:^|; )better-auth\.session_token=([^;]*)/
      );
      if (betterMatch?.[1]) {
        try {
          active = decodeURIComponent(betterMatch[1]);
        } catch {
          active = betterMatch[1];
        }
      }
    }
  }
  return active;
}

function waitForRetry(delay: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, delay);
    function abort() {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    }
    if (signal?.aborted) abort();
    else signal?.addEventListener("abort", abort, { once: true });
  });
}

/**
 * Execute a GraphQL query/mutation against the /api/graphql endpoint.
 */
export async function gql<T = unknown>(
  query: string,
  variables?: GraphQLVariables,
  tokenOrOptions?: string | null | GqlRequestOptions
): Promise<T> {
  const opts: GqlRequestOptions =
    typeof tokenOrOptions === "object" && tokenOrOptions !== null
      ? tokenOrOptions
      : { token: tokenOrOptions };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const activeToken = resolveToken(opts.token);
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const endpoint =
    typeof window !== "undefined"
      ? "/api/graphql"
      : `${(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "")}/api/graphql`;

  // Only retry known reads. A mutation can have leading comments or fragments.
  const maxRetries = /^\s*(?:query\b|\{)/.test(query) ? MAX_QUERY_RETRIES : 0;
  const body = JSON.stringify({ query, variables });

  for (let attempt = 0; ; attempt++) {
    if (opts.signal?.aborted) throw new DOMException("Aborted", "AbortError");

    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    opts.signal?.addEventListener("abort", onExternalAbort, { once: true });
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let failure: Error;
    let retryable = true;
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body,
        cache: "no-store",
        signal: controller.signal,
      });

      const contentType = res.headers.get("content-type") || "";
      const isJson = /application\/(?:graphql-response\+)?json\b/i.test(
        contentType
      );
      retryable = res.status >= 500 || res.status === 408;
      const json: GraphQLResponse<T> | undefined = isJson
        ? await res.json()
        : undefined;

      if (json?.errors?.length) {
        failure = new Error(json.errors[0].message || "GraphQL request failed");
        retryable =
          (res.ok || retryable) &&
          json.errors.every(
            ({ extensions }) =>
              !NON_RETRYABLE_CODES.has(extensions?.code ?? "") &&
              (extensions?.statusCode ?? res.status) >= 500
          );
      } else if (!res.ok || !json) {
        failure = new Error(`GraphQL HTTP error ${res.status}`);
      } else {
        return json.data as T;
      }
    } catch (error) {
      if (opts.signal?.aborted) throw new DOMException("Aborted", "AbortError");
      if (controller.signal.aborted) {
        retryable = true;
        failure = new Error(
          `GraphQL request timed out after ${REQUEST_TIMEOUT_MS}ms`
        );
      } else {
        failure = error instanceof Error ? error : new Error(String(error));
      }
    } finally {
      clearTimeout(timeoutId);
      opts.signal?.removeEventListener("abort", onExternalAbort);
    }

    if (!retryable || attempt >= maxRetries) throw failure;
    await waitForRetry(RETRY_BASE_MS * 2 ** attempt, opts.signal);
  }
}
