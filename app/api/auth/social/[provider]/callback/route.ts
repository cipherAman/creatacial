// ─── OAuth Callback Route ───────────────────────────────
// Handles the callback from the social platform after user authorizes.
// GET /api/auth/social/[provider]/callback

import { NextRequest, NextResponse } from "next/server";
import { getProvider } from "@/lib/providers/index";
import { SocialService } from "@/lib/services/social.service";
import { AnalyticsService } from "@/lib/services/analytics.service";
import { authenticateRequest, extractToken } from "@/lib/middleware/auth-guard";
import type { Platform } from "@/generated/prisma/client";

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
  const dashboardUrl = new URL("/dashboard/accounts", request.url);

  if (!platform) {
    dashboardUrl.searchParams.set("error", "unsupported_provider");
    return NextResponse.redirect(dashboardUrl);
  }

  // Verify CSRF state and provider binding BEFORE processing callback params
  const state = request.nextUrl.searchParams.get("state");
  const storedState = request.cookies.get("oauth_state")?.value;
  const storedPlatform = request.cookies.get("oauth_platform")?.value;

  if (!state || !storedState || state !== storedState || storedPlatform !== slug) {
    dashboardUrl.searchParams.set("error", "invalid_state");
    return NextResponse.redirect(dashboardUrl);
  }

  const errorCode =
    request.nextUrl.searchParams.get("error_code") ||
    request.nextUrl.searchParams.get("error");
  if (errorCode) {
    const rawMsg =
      request.nextUrl.searchParams.get("error_message") ||
      request.nextUrl.searchParams.get("error_description") ||
      "Authorization denied";
    dashboardUrl.searchParams.set("error", rawMsg.slice(0, 200));
    const errRes = NextResponse.redirect(dashboardUrl);
    errRes.cookies.delete("oauth_state");
    errRes.cookies.delete("oauth_platform");
    return errRes;
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    dashboardUrl.searchParams.set("error", "Authorization code missing");
    return NextResponse.redirect(dashboardUrl);
  }

  const token = extractToken(request as unknown as Request);
  const auth = token ? await authenticateRequest(token).catch(() => null) : null;
  if (!auth) {
    dashboardUrl.searchParams.set("error", "not_authenticated");
    return NextResponse.redirect(dashboardUrl);
  }

  try {
    const configured = hasPlatformCredentials(platform);
    const isMock = !configured && process.env.NODE_ENV !== "production";

    if (!configured && process.env.NODE_ENV === "production") {
      dashboardUrl.searchParams.set("error", "provider_not_configured");
      return NextResponse.redirect(dashboardUrl);
    }

    let result;
    if (isMock) {
      const mockNames: Record<string, { username: string; displayName: string }> = {
        THREADS: { username: "demo_threads", displayName: "Demo Threads Account" },
        INSTAGRAM: { username: "demo_instagram", displayName: "Demo Instagram Profile" },
        YOUTUBE: { username: "demo_youtube", displayName: "Demo YouTube Channel" },
        LINKEDIN: { username: "demo_linkedin", displayName: "Demo LinkedIn Page" },
        FACEBOOK: { username: "demo_facebook", displayName: "Demo Facebook Page" },
      };
      const meta = mockNames[platform] || { username: "demo_creator", displayName: `Demo ${platform}` };
      result = {
        accessToken: "mock_access_token",
        refreshToken: "mock_refresh_token",
        expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
        profile: {
          platformId: `mock_${platform.toLowerCase()}_${auth.user.id}`,
          username: meta.username,
          displayName: meta.displayName,
          avatarUrl: "",
          followers: 1250,
          following: 340,
          totalPosts: 45,
        },
      };
    } else {
      const provider = getProvider(platform);
      let origin = new URL(request.url).origin;
      if (slug === "instagram" && origin.startsWith("http://localhost")) {
        origin = origin.replace("http://", "https://");
      }
      const redirectUri = `${origin}/api/auth/social/${slug}/callback`;
      result = await provider.exchangeCode(code, redirectUri);
    }

    const savedAccount = await SocialService.connectAccount(auth.user.id, {
      platform,
      platformId: result.profile.platformId,
      username: result.profile.username,
      displayName: result.profile.displayName,
      avatarUrl: result.profile.avatarUrl,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      tokenExpiry: result.expiresAt,
    });

    if (result.profile.followers != null) {
      AnalyticsService.saveSnapshot(savedAccount.id, {
        followers: result.profile.followers ?? 0,
        following: result.profile.following ?? 0,
        totalPosts: result.profile.totalPosts ?? 0,
        engagement: 0,
        reach: 0,
        impressions: 0,
      }).catch((err) =>
        console.warn(`[OAuth Callback] Failed to seed analytics snapshot for ${slug}:`, err?.message)
      );
    }

    dashboardUrl.searchParams.set("success", slug);
    const res = NextResponse.redirect(dashboardUrl);
    res.cookies.delete("oauth_state");
    res.cookies.delete("oauth_platform");
    return res;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "connection_failed";
    console.error(`[OAuth Callback] Error for ${slug}:`, msg);
    dashboardUrl.searchParams.set("error", msg.slice(0, 200));
    const res = NextResponse.redirect(dashboardUrl);
    res.cookies.delete("oauth_state");
    res.cookies.delete("oauth_platform");
    return res;
  }
}
