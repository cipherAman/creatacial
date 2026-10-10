// ─── GraphQL Client Utility ─────────────────────────────
// Lightweight fetch-based GraphQL client for use in Server and Client components.
// No external dependency required — uses native fetch.
// Includes request timeout and automatic retry with exponential backoff.

type GraphQLVariables = Record<string, unknown>;

interface GraphQLResponse<T = unknown> {
  data?: T;
  errors?: Array<{ message: string; path?: string[] }>;
}

// ─── Resilience Config ──────────────────────────────────
const REQUEST_TIMEOUT_MS = 15_000; // 15-second hard timeout per attempt
const MAX_RETRIES = 2;             // Up to 2 retries (3 total attempts)
const RETRY_BASE_MS = 500;         // Exponential backoff base delay

/**
 * Execute a GraphQL query/mutation against the /api/graphql endpoint.
 * Automatically attaches the session token from cookies (server-side)
 * or localStorage (client-side).
 *
 * Includes a 15-second timeout per attempt and retries transient failures
 * up to 2 times with exponential backoff (500ms → 1s).
 */
export async function gql<T = unknown>(
  query: string,
  variables?: GraphQLVariables,
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };

  // Resolve token: explicit parameter → localStorage → cookies
  let activeToken = token;
  if (!activeToken && typeof window !== "undefined") {
    activeToken = localStorage.getItem("session_token");
    if (!activeToken) {
      const match = document.cookie.match(/(?:^|; )session_token=([^;]*)/);
      if (match) {
        activeToken = decodeURIComponent(match[1] || "");
      } else {
        const betterMatch = document.cookie.match(/(?:^|; )better-auth\.session_token=([^;]*)/);
        if (betterMatch) activeToken = decodeURIComponent(betterMatch[1] || "");
      }
    }
  }

  if (activeToken) {
    headers.Authorization = `Bearer ${activeToken}`;
  }

  const endpoint =
    typeof window !== "undefined"
      ? "/api/graphql"
      : `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/graphql`;

  // ─── Retry Loop with Exponential Backoff ──────────────
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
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
      const json: GraphQLResponse<T> = await res.json();

      if (json.errors?.length) {
        const msg = "GraphQL Error: " + JSON.stringify(json.errors);
        const error = new Error(msg);

        // Don't retry auth or validation errors — they won't resolve on retry
        const isNonRetryable = json.errors.some(
          (e) =>
            e.message.includes("Authentication") ||
            e.message.includes("UNAUTHENTICATED") ||
            e.message.includes("VALIDATION_ERROR")
        );
        if (isNonRetryable) throw error;

        lastError = error;
      } else {
        return json.data as T;
      }
    } catch (error: any) {
      clearTimeout(timeoutId);

      // Convert AbortError to a readable timeout message
      if (error.name === "AbortError") {
        lastError = new Error(
          `GraphQL request timed out after ${REQUEST_TIMEOUT_MS}ms`
        );
      } else {
        lastError = error;
      }

      // Don't retry auth errors — immediate throw
      if (
        error.message?.includes("Authentication") ||
        error.message?.includes("UNAUTHENTICATED")
      ) {
        throw error;
      }
    }

    // Exponential backoff before next retry (500ms → 1000ms)
    if (attempt < MAX_RETRIES) {
      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_BASE_MS * Math.pow(2, attempt))
      );
    }
  }

  throw lastError || new Error("GraphQL request failed after retries");
}
