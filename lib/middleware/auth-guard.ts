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
const sessionCache = new Map<string, { auth: AuthContext; expiresAt: number }>();
const SESSION_CACHE_TTL_MS = 5_000;

function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/**
 * Invalidate cached sessions by sessionId, userId, or clear all.
 */
export function invalidateSessionCache(filter?: { sessionId?: string; userId?: string }) {
  if (!filter) {
    sessionCache.clear();
    return;
  }
  for (const [key, entry] of sessionCache) {
    if (
      (filter.sessionId && entry.auth.sessionId === filter.sessionId) ||
      (filter.userId && entry.auth.user.id === filter.userId)
    ) {
      sessionCache.delete(key);
    }
  }
}

/**
 * Validates a session token and returns the authenticated user context.
 */
export async function authenticateRequest(
  token: string | null | undefined
): Promise<AuthContext> {
  if (!token) {
    throw new AuthenticationError("No session token provided");
  }

  const cleanToken = (token.startsWith("Bearer ") ? token.slice(7) : token).trim();
  const databaseToken = cleanToken.split(".")[0];
  if (!databaseToken) {
    throw new AuthenticationError("Invalid session token");
  }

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
    await prisma.session.deleteMany({ where: { id: session.id } });
    sessionCache.delete(databaseToken);
    throw new AuthenticationError("Session expired");
  }

  const auth: AuthContext = {
    user: session.user,
    sessionId: session.id,
  };

  sessionCache.set(databaseToken, {
    auth,
    expiresAt: Date.now() + SESSION_CACHE_TTL_MS,
  });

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
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookieHeader = request.headers.get("cookie");
  if (cookieHeader) {
    const betterMatch = cookieHeader.match(/(?:^|; )better-auth\.session_token=([^;]+)/);
    if (betterMatch?.[1]) {
      return safeDecodeURIComponent(betterMatch[1]);
    }

    const customMatch = cookieHeader.match(/(?:^|; )session_token=([^;]+)/);
    if (customMatch?.[1]) {
      return safeDecodeURIComponent(customMatch[1]);
    }
  }

  return null;
}
