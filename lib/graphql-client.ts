// ─── GraphQL Client Utility ─────────────────────────────
// Lightweight fetch-based GraphQL client for use in Server and Client components.
// Handles timeouts, safe retries for idempotent queries, and AbortSignal forwarding.

type GraphQLVariables = Record<string, unknown>;

interface GraphQLResponse<T = unknown> {
  data?: T;
  errors?: Array<{
    message: string;
    path?: string[];
    extensions?: { code?: string; statusCode?: number; fields?: Record<string, string> };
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
]);

function resolveToken(explicitToken?: string | null): string | null | undefined {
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
      const betterMatch = document.cookie.match(/(?:^|; )better-auth\.session_token=([^;]*)/);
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

function isMutationQuery(query: string): boolean {
  return /^\s*mutation\b/i.test(query);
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

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const activeToken = resolveToken(opts.token);
  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const endpoint =
    typeof window !== "undefined"
      ? "/api/graphql"
      : `${(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "")}/api/graphql`;

  // Never automatically retry mutations to avoid duplicate side effects
  const maxRetries = isMutationQuery(query) ? 0 : MAX_QUERY_RETRIES;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (opts.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }

    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    opts.signal?.addEventListener("abort", onExternalAbort, { once: true });
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({ query, variables }),
        cache: "no-store",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      opts.signal?.removeEventListener("abort", onExternalAbort);

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error(`Unexpected response status ${res.status}`);
      }

      const json: GraphQLResponse<T> = await res.json();

      if (json.errors?.length) {
        const firstErr = json.errors[0];
        const msg = firstErr?.message || "GraphQL request failed";
        const error = new Error(msg);

        const isNonRetryable = json.errors.some(
          (e) =>
            (e.extensions?.code && NON_RETRYABLE_CODES.has(e.extensions.code)) ||
            e.message.includes("Authentication") ||
            e.message.includes("UNAUTHENTICATED") ||
            e.message.includes("VALIDATION_ERROR")
        );
        if (isNonRetryable) throw error;

        lastError = error;
      } else if (!res.ok) {
        lastError = new Error(`GraphQL HTTP error ${res.status}`);
      } else {
        return json.data as T;
      }
    } catch (error: unknown) {
      clearTimeout(timeoutId);
      opts.signal?.removeEventListener("abort", onExternalAbort);

      if (opts.signal?.aborted) {
        throw error;
      }

      if (error instanceof Error && error.name === "AbortError") {
        lastError = new Error(`GraphQL request timed out after ${REQUEST_TIMEOUT_MS}ms`);
      } else {
        lastError = error instanceof Error ? error : new Error(String(error));
      }

      if (
        lastError.message.includes("Authentication") ||
        lastError.message.includes("UNAUTHENTICATED")
      ) {
        throw lastError;
      }
    }

    if (attempt < maxRetries) {
      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_BASE_MS * Math.pow(2, attempt))
      );
    }
  }

  throw lastError || new Error("GraphQL request failed after retries");
}
