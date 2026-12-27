// ─── OAuth Connect Route ────────────────────────────────
// Redirects the user to the social platform's OAuth authorization page.
// GET /api/auth/social/[provider]

import { NextRequest, NextResponse } from "next/server";
import { getProvider } from "@/lib/providers/index";
import { authenticateRequest, extractToken } from "@/lib/middleware/auth-guard";
import type { Platform } from "@/generated/prisma/client";
import { randomBytes } from "crypto";

const SUPPORTED: Record<string, Platform> = {
  threads: "THREADS",
  instagram: "INSTAGRAM",
  youtube: "YOUTUBE",
  linkedin: "LINKEDIN",
  facebook: "FACEBOOK",
};

function hasPlatformCredentials(platform: Platform): boolean {
  switch (platform) {
    case "THREADS":
      return Boolean(process.env.THREADS_CLIENT_ID);
    case "INSTAGRAM":
      return Boolean(process.env.INSTAGRAM_CLIENT_ID);
    case "YOUTUBE":
      return Boolean(process.env.YOUTUBE_CLIENT_ID);
    case "LINKEDIN":
      return Boolean(process.env.LINKEDIN_CLIENT_ID);
    case "FACEBOOK":
      return Boolean(process.env.FACEBOOK_APP_ID);
    default:
      return false;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: slug } = await params;
  const platform = SUPPORTED[slug];

  if (!platform) {
    return NextResponse.json({ error: `Unsupported provider: ${slug}` }, { status: 400 });
  }

  const token = extractToken(request as unknown as Request);
  const auth = token ? await authenticateRequest(token).catch(() => null) : null;
  if (!auth) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const provider = getProvider(platform);
    let origin = new URL(request.url).origin;
    if (slug === "instagram" && origin.startsWith("http://localhost")) {
      origin = origin.replace("http://", "https://");
    }
    const redirectUri = `${origin}/api/auth/social/${slug}/callback`;
    const state = randomBytes(32).toString("hex");
    const isMock = !hasPlatformCredentials(platform);

    if (isMock && process.env.NODE_ENV === "production") {
      return NextResponse.redirect(
        new URL(`/dashboard/accounts?error=provider_not_configured`, request.url)
      );
    }

    const destination = isMock
      ? (() => {
          const callbackUrl = new URL(`/api/auth/social/${slug}/callback`, request.url);
          callbackUrl.searchParams.set("state", state);
          callbackUrl.searchParams.set("code", "mock_code");
          return callbackUrl.toString();
        })()
      : provider.getAuthUrl(state, redirectUri);

    const res = NextResponse.redirect(destination);
    const cookieOpts = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      maxAge: 600,
      path: "/",
    };
    res.cookies.set("oauth_state", state, cookieOpts);
    res.cookies.set("oauth_platform", slug, cookieOpts);

    return res;
  } catch (error) {
    console.error(`[OAuth] Error initiating ${slug} auth:`, error);
    return NextResponse.redirect(
      new URL(`/dashboard/accounts?error=provider_unavailable`, request.url)
    );
  }
}
