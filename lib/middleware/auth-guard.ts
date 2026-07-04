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

/**
 * Validates a session token and returns the authenticated user context.
 * Used by GraphQL context builder and API route handlers.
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

  return {
    user: session.user,
    sessionId: session.id,
  };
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
  console.log("[DEBUG] extractToken: cookieHeader =", cookieHeader);
  if (cookieHeader) {
    // Check better-auth session token first
    let match = cookieHeader.match(/better-auth\.session_token=([^;]+)/);
    if (match) {
      const decoded = decodeURIComponent(match[1]);
      console.log("[DEBUG] extractToken: matched better-auth.session_token =", decoded);
      return decoded;
    }

    // Check custom session token (ensuring we don't accidentally match better-auth.session_token)
    match = cookieHeader.match(/(?:^|; )session_token=([^;]*)/);
    if (match && match[1]) {
      const decoded = decodeURIComponent(match[1]);
      console.log("[DEBUG] extractToken: matched custom session_token =", decoded);
      return decoded;
    }
  }

  console.log("[DEBUG] extractToken: no token found");
  return null;
}
