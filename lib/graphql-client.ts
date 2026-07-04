// ─── GraphQL Client Utility ─────────────────────────────
// Lightweight fetch-based GraphQL client for use in Server and Client components.
// No external dependency required — uses native fetch.

type GraphQLVariables = Record<string, unknown>;

interface GraphQLResponse<T = unknown> {
  data?: T;
  errors?: Array<{ message: string; path?: string[] }>;
}

/**
 * Execute a GraphQL query/mutation against the /api/graphql endpoint.
 * Automatically attaches the session token from cookies (server-side)
 * or localStorage (client-side).
 */
export async function gql<T = unknown>(
  query: string,
  variables?: GraphQLVariables,
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };

  // Resolve token: explicit parameter, localStorage, or cookies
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

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });

  const json: GraphQLResponse<T> = await res.json();

  if (json.errors?.length) {
    const msg = json.errors.map((e) => e.message).join(", ");
    throw new Error(msg);
  }

  return json.data as T;
}
