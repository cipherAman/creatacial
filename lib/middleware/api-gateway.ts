// ─── API Gateway Middleware ──────────────────────────────
// Composes rate limiting, auth, logging, and error handling

import { RATE_LIMITS } from "@/lib/constants";
import { enforceRateLimit } from "./rate-limiter";
import {
  authenticateRequest,
  extractToken,
  type AuthContext,
} from "./auth-guard";
import { AppError, formatError } from "@/lib/utils/errors";

interface GatewayOptions {
  requireAuth?: boolean;
  rateLimit?: keyof typeof RATE_LIMITS;
}

interface GatewayResult {
  auth: AuthContext | null;
}

/**
 * API Gateway middleware pipeline.
 * Composes: Rate Limiting → Authentication → Request Context
 */
export async function apiGateway(
  request: Request,
  options: GatewayOptions = {}
): Promise<GatewayResult> {
  const { requireAuth = true, rateLimit } = options;

  // 1. Rate Limiting
  if (rateLimit) {
    const identifier = getClientIdentifier(request);
    await enforceRateLimit(identifier, RATE_LIMITS[rateLimit]);
  }

  // 2. Authentication
  let auth: AuthContext | null = null;
  if (requireAuth) {
    const token = extractToken(request);
    auth = await authenticateRequest(token);
  }

  return { auth };
}

/**
 * Wraps an API handler with error formatting.
 */
export function withErrorHandling(
  handler: (request: Request) => Promise<Response>
): (request: Request) => Promise<Response> {
  return async (request: Request) => {
    try {
      return await handler(request);
    } catch (error) {
      const formatted = formatError(error);

      // Log non-operational errors
      if (error instanceof AppError && !error.isOperational) {
        console.error("[API Gateway] Unexpected error:", error);
      }

      return new Response(JSON.stringify({ error: formatted }), {
        status: formatted.statusCode,
        headers: { "Content-Type": "application/json" },
      });
    }
  };
}

// ─── Helpers ────────────────────────────────────────────

function getClientIdentifier(request: Request): string {
  // Prefer authenticated user ID, fall back to IP
  const token = extractToken(request);
  if (token) return `user:${token.slice(0, 16)}`;

  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "unknown";
  return `ip:${ip}`;
}
