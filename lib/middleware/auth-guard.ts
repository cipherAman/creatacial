// ─── Auth Guard Middleware ───────────────────────────────
// Validates session tokens and attaches user context

import { prisma } from "@/lib/prisma";
import { AuthenticationError } from "@/lib/utils/errors";

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
}

export interface AuthContext {
  user: AuthUser;
  sessionId: string;
}

// ─── Short-lived Session Cache ──────────────────────────
// Deduplicates parallel auth lookups that occur when layout + page
// components fire simultaneous GraphQL requests with the same token.
// Without this, every navigation triggers 4 redundant DB roundtrips.
const sessionCache = new Map<string, { auth: AuthContext; expiresAt: number }>();
const SESSION_CACHE_TTL_MS = 5_000;

/**
 * Validates a session token and returns the authenticated user context.
 * Uses a short-lived in-memory cache to avoid duplicate DB queries
 * when multiple requests arrive with the same token within 5 seconds.
 */
export async function authenticateRequest(
  token: string | null | undefined
): Promise<AuthContext> {
  if (!token) {
    throw new AuthenticationError("No session token provided");
  }

  // Strip "Bearer " prefix if present
  const cleanToken = token.startsWith("Bearer ") ? token.slice(7) : token;

  // Better Auth tokens in cookies/headers are formatted as "token.signature".
  // The database only stores the first (base token) part, so we split by "." and query using it.
  const databaseToken = cleanToken.split(".")[0];

  // Check in-memory cache first (avoids duplicate DB hits from parallel requests)
  const cached = sessionCache.get(databaseToken);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.auth;
  }

  const session = await prisma.session.findUnique({
    where: { token: databaseToken },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          avatarUrl: true,
        },
      },
    },
  });

  if (!session) {
    throw new AuthenticationError("Invalid session token");
  }

  if (session.expiresAt < new Date()) {
    // Clean up expired session
    await prisma.session.delete({ where: { id: session.id } });
    throw new AuthenticationError("Session expired");
  }

  const auth: AuthContext = {
    user: session.user,
    sessionId: session.id,
  };

  // Cache the result to deduplicate parallel lookups
  sessionCache.set(databaseToken, {
    auth,
    expiresAt: Date.now() + SESSION_CACHE_TTL_MS,
  });

  // Periodically prune expired entries to prevent unbounded growth
  if (sessionCache.size > 100) {
    const now = Date.now();
    for (const [key, value] of sessionCache) {
      if (value.expiresAt <= now) sessionCache.delete(key);
    }
  }

  return auth;
}

/**
 * Optional authentication — returns null context if no token.
 * Used for public endpoints that have enhanced behavior for logged-in users.
 */
export async function optionalAuth(
  token: string | null | undefined
): Promise<AuthContext | null> {
  if (!token) return null;
  try {
    return await authenticateRequest(token);
  } catch {
    return null;
  }
}

/**
 * Extract session token from request headers.
 */
export function extractToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  // Also check cookies
  const cookieHeader = request.headers.get("cookie");
  if (cookieHeader) {
    // Check better-auth session token first
    let match = cookieHeader.match(/better-auth\.session_token=([^;]+)/);
    if (match) {
      return decodeURIComponent(match[1]);
    }

    // Check custom session token (ensuring we don't accidentally match better-auth.session_token)
    match = cookieHeader.match(/(?:^|; )session_token=([^;]*)/);
    if (match && match[1]) {
      return decodeURIComponent(match[1]);
    }
  }

  return null;
}
