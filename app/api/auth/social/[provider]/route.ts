// ─── OAuth Connect Route ────────────────────────────────
// Redirects the user to the social platform's OAuth authorization page.
// GET /api/auth/social/[provider]

import { NextRequest, NextResponse } from "next/server";
import { getProvider } from "@/lib/providers/index";
import type { Platform } from "@/generated/prisma/client";
import { randomBytes } from "crypto";

const SUPPORTED: Record<string, Platform> = {
  threads: "THREADS",
  instagram: "INSTAGRAM",
  youtube: "YOUTUBE",
  linkedin: "LINKEDIN",
  facebook: "FACEBOOK",
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider: slug } = await params;
  const platform = SUPPORTED[slug];

  if (!platform) {
    return NextResponse.json({ error: `Unsupported provider: ${slug}` }, { status: 400 });
  }

  try {
    const provider = getProvider(platform);
    let origin = new URL(request.url).origin;
    // Meta strictly requires HTTPS for Instagram redirect URIs, even on localhost.
    if (slug === "instagram" && origin.startsWith("http://localhost")) {
      origin = origin.replace("http://", "https://");
    }
    provider.setRedirectUri(`${origin}/api/auth/social/${slug}/callback`);
    const state = randomBytes(32).toString("hex");

    const isMock = (platform === "THREADS" && !process.env.THREADS_CLIENT_ID) ||
      (platform === "INSTAGRAM" && !process.env.INSTAGRAM_CLIENT_ID) ||
      (platform === "YOUTUBE" && !process.env.YOUTUBE_CLIENT_ID) ||
      (platform === "LINKEDIN" && !process.env.LINKEDIN_CLIENT_ID) ||
      (platform === "FACEBOOK" && !process.env.FACEBOOK_APP_ID);

    if (isMock) {
      const callbackUrl = new URL(`/api/auth/social/${slug}/callback`, request.url);
      callbackUrl.searchParams.set("state", state);
      callbackUrl.searchParams.set("code", "mock_code");

      const res = NextResponse.redirect(callbackUrl);
      res.cookies.set("oauth_state", state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 600, // 10 minutes
        path: "/",
      });
      res.cookies.set("oauth_platform", slug, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 600,
        path: "/",
      });

      return res;
    }

    const authUrl = provider.getAuthUrl(state);
    const res = NextResponse.redirect(authUrl);
    res.cookies.set("oauth_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    });
    res.cookies.set("oauth_platform", slug, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    });

    return res;
  } catch (error) {
    console.error(`[OAuth] Error initiating ${slug} auth:`, error);
    return NextResponse.redirect(
      new URL(`/dashboard/accounts?error=provider_unavailable`, request.url)
    );
  }
}
