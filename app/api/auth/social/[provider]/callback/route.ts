// ─── OAuth Callback Route ───────────────────────────────
// Handles the callback from the social platform after user authorizes.
// GET /api/auth/social/[provider]/callback

import { NextRequest, NextResponse } from "next/server";
// Forced recompile comment
import { getProvider } from "@/lib/providers/index";
import { SocialService } from "@/lib/services/social.service";
import { AnalyticsService } from "@/lib/services/analytics.service";
import { authenticateRequest, extractToken } from "@/lib/middleware/auth-guard";
import type { Platform } from "@/generated/prisma/client";

const SUPPORTED: Record<string, Platform> = {
  twitter: "TWITTER",
  instagram: "INSTAGRAM",
  youtube: "YOUTUBE",
  linkedin: "LINKEDIN",
  facebook: "FACEBOOK",
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  console.log("[DEBUG] Callback GET handler entered. URL =", request.url);
  const { provider: slug } = await params;
  const platform = SUPPORTED[slug];
  const dashboardUrl = new URL("/dashboard/accounts", request.url);

  if (!platform) {
    dashboardUrl.searchParams.set("error", "unsupported_provider");
    return NextResponse.redirect(dashboardUrl);
  }

  // Verify CSRF state
  const state = request.nextUrl.searchParams.get("state");
  const storedState = request.cookies.get("oauth_state")?.value;

  // Check for platform error first (before state check) — Meta sends error_code + error_message
  const errorCode = request.nextUrl.searchParams.get("error_code");
  const errorMessage =
    request.nextUrl.searchParams.get("error_message") ||
    request.nextUrl.searchParams.get("error_description") ||
    "Authorization denied";
  if (errorCode) {
    dashboardUrl.searchParams.set("error", errorMessage);
    return NextResponse.redirect(dashboardUrl);
  }

  if (!state || state !== storedState) {
    dashboardUrl.searchParams.set("error", "invalid_state");
    return NextResponse.redirect(dashboardUrl);
  }

  // Get authorization code
  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    dashboardUrl.searchParams.set("error", errorMessage);
    return NextResponse.redirect(dashboardUrl);
  }

  // Authenticate the user (they should already be logged in)
  const token = extractToken(request as unknown as Request);
  const auth = token ? await authenticateRequest(token).catch(() => null) : null;
  if (!auth) {
    dashboardUrl.searchParams.set("error", "not_authenticated");
    return NextResponse.redirect(dashboardUrl);
  }

  try {
    const isMock = code === "mock_code" ||
      (platform === "TWITTER" && !process.env.TWITTER_CLIENT_ID) ||
      (platform === "INSTAGRAM" && !process.env.INSTAGRAM_CLIENT_ID) ||
      (platform === "YOUTUBE" && !process.env.YOUTUBE_CLIENT_ID) ||
      (platform === "LINKEDIN" && !process.env.LINKEDIN_CLIENT_ID) ||
      (platform === "FACEBOOK" && !process.env.FACEBOOK_APP_ID);

    let result;
    if (isMock) {
      const mockUsernames: Record<string, string> = {
        TWITTER: "demo_twitter",
        INSTAGRAM: "demo_instagram",
        YOUTUBE: "demo_youtube",
        LINKEDIN: "demo_linkedin",
        FACEBOOK: "demo_facebook",
      };
      const mockDisplayNames: Record<string, string> = {
        TWITTER: "Demo X/Twitter Account",
        INSTAGRAM: "Demo Instagram Profile",
        YOUTUBE: "Demo YouTube Channel",
        LINKEDIN: "Demo LinkedIn Page",
        FACEBOOK: "Demo Facebook Page",
      };
      result = {
        accessToken: "mock_access_token",
        refreshToken: "mock_refresh_token",
        expiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
        profile: {
          platformId: `mock_${platform.toLowerCase()}_id`,
          username: mockUsernames[platform] || "demo_creator",
          displayName: mockDisplayNames[platform] || `Demo ${platform}`,
          avatarUrl: "",
        }
      };
    } else {
      const provider = getProvider(platform);
      let origin = new URL(request.url).origin;
      if (slug === "instagram" && origin.startsWith("http://localhost")) {
        origin = origin.replace("http://", "https://");
      }
      provider.setRedirectUri(`${origin}/api/auth/social/${slug}/callback`);
      result = await provider.exchangeCode(code);
    }

    // Save encrypted tokens and account info to database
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

    // Seed an initial AnalyticsSnapshot from the profile data so follower
    // counts appear immediately without waiting for the worker to run.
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

    // Clear OAuth cookies
    res.cookies.delete("oauth_state");
    res.cookies.delete("oauth_platform");

    return res;
  } catch (error: any) {
    console.error(`[OAuth Callback] Error for ${slug}:`, error);
    dashboardUrl.searchParams.set("error", error.message || "connection_failed");
    return NextResponse.redirect(dashboardUrl);
  }
}
