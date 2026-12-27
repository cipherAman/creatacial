// ─── GraphQL Context Builder ────────────────────────────
// Builds request context with optional auth for all resolvers

import { optionalAuth, extractToken, type AuthContext } from "@/lib/middleware/auth-guard";
import { AuthenticationError } from "@/lib/utils/errors";

export interface GqlContext {
  auth: AuthContext | null;
  request: Request;
}

export async function createContext(request: Request): Promise<GqlContext> {
  const token = extractToken(request);
  const auth = await optionalAuth(token);
  return { auth, request };
}

/**
 * Helper to require auth inside a resolver.
 * Throws AuthenticationError if not authenticated.
 */
export function requireAuth(ctx: GqlContext): AuthContext {
  if (!ctx.auth) {
    throw new AuthenticationError();
  }
  return ctx.auth;
}
