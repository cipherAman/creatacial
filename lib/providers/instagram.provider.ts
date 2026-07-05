// ─── Instagram Provider ─────────────────────────────────

import {
  BaseSocialProvider,
  type SocialPost,
  type PublishResult,
  type ProfileData,
  type AnalyticsData,
  type PostMetrics,
  type TokenRefreshResult,
} from "./base.provider";
import { PlatformError } from "@/lib/utils/errors";

const GRAPH_API = "https://graph.instagram.com/v21.0";
const IG_AUTH_URL = "https://api.instagram.com/oauth/authorize";
const IG_TOKEN_URL = "https://api.instagram.com/oauth/access_token";

export class InstagramProvider extends BaseSocialProvider {
  readonly platform = "INSTAGRAM";

  private clientId = process.env.INSTAGRAM_CLIENT_ID || "";
  private clientSecret = process.env.INSTAGRAM_CLIENT_SECRET || "";
  private redirectUri = process.env.INSTAGRAM_REDIRECT_URI || "";

  async publish(accessToken: string, post: SocialPost): Promise<PublishResult> {
    // Instagram Graph API requires a two-step process:
    // 1. Create media container → 2. Publish container
    if (!post.mediaUrls?.length) {
      throw new PlatformError("Instagram", "Instagram requires at least one image or video");
    }

    // Step 1: Create container
    const containerRes = await fetch(`${GRAPH_API}/me/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image_url: post.mediaUrls[0],
        caption: post.content,
        access_token: accessToken,
      }),
    });
    if (!containerRes.ok) throw new PlatformError("Instagram", "Container creation failed");
    const { id: containerId } = await containerRes.json();

    // Step 2: Publish
    const publishRes = await fetch(`${GRAPH_API}/me/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        creation_id: containerId,
        access_token: accessToken,
      }),
    });
    if (!publishRes.ok) throw new PlatformError("Instagram", "Publish failed");
    const { id: mediaId } = await publishRes.json();

    return {
      platformPostId: mediaId,
      url: `https://www.instagram.com/p/${mediaId}`,
    };
  }

  async deletePost(_accessToken: string, _postId: string): Promise<void> {
    // Instagram doesn't support deleting posts via API
    throw new PlatformError("Instagram", "Delete not supported via API");
  }

  async getProfile(accessToken: string): Promise<ProfileData> {
    const res = await fetch(
      `${GRAPH_API}/me?fields=id,username,name,profile_picture_url,followers_count,follows_count,media_count&access_token=${accessToken}`
    );
    if (!res.ok) throw new PlatformError("Instagram", "Profile fetch failed");
    const data = await res.json();
    return {
      platformId: data.id,
      username: data.username,
      displayName: data.name || data.username,
      avatarUrl: data.profile_picture_url,
      followers: data.followers_count ?? 0,
      following: data.follows_count ?? 0,
      totalPosts: data.media_count ?? 0,
    };
  }

  async getAnalytics(accessToken: string): Promise<AnalyticsData> {
    const profile = await this.getProfile(accessToken);
    // Instagram Insights API for engagement metrics
    const insightsRes = await fetch(
      `${GRAPH_API}/me/insights?metric=impressions,reach,accounts_engaged&period=day&access_token=${accessToken}`
    );
    let engagement = 0, reach = 0, impressions = 0;
    if (insightsRes.ok) {
      const insights = await insightsRes.json();
      for (const metric of insights.data || []) {
        const val = metric.values?.[0]?.value ?? 0;
        if (metric.name === "impressions") impressions = val;
        if (metric.name === "reach") reach = val;
        if (metric.name === "accounts_engaged") engagement = val;
      }
    }
    return { followers: profile.followers, following: profile.following, totalPosts: profile.totalPosts, engagement, reach, impressions };
  }

  async getPostMetrics(accessToken: string, postId: string): Promise<PostMetrics> {
    const res = await fetch(
      `${GRAPH_API}/${postId}/insights?metric=impressions,reach,likes,comments,shares&access_token=${accessToken}`
    );
    if (!res.ok) throw new PlatformError("Instagram", "Metrics fetch failed");
    const { data } = await res.json();
    const m: Record<string, number> = {};
    for (const metric of data || []) m[metric.name] = metric.values?.[0]?.value ?? 0;
    return { likes: m.likes ?? 0, comments: m.comments ?? 0, shares: m.shares ?? 0, reach: m.reach ?? 0, impressions: m.impressions ?? 0 };
  }

  async refreshToken(refreshToken: string): Promise<TokenRefreshResult> {
    const res = await fetch(
      `${GRAPH_API}/refresh_access_token?grant_type=ig_refresh_token&access_token=${refreshToken}`
    );
    if (!res.ok) throw new PlatformError("Instagram", "Token refresh failed");
    const data = await res.json();
    return {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + data.expires_in * 1000),
    };
  }

  getAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      scope: "instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights",
      response_type: "code",
      state,
    });
    return `${IG_AUTH_URL}?${params}`;
  }
  async exchangeCode(code: string) {
    const res = await fetch(IG_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        grant_type: "authorization_code",
        redirect_uri: this.redirectUri,
        code,
      }),
    });
    if (!res.ok) throw new PlatformError("Instagram", "Code exchange failed");
    const tokens = await res.json();
    const profile = await this.getProfile(tokens.access_token);
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.access_token,
      expiresAt: new Date(Date.now() + (tokens.expires_in || 5184000) * 1000),
      profile,
    };
  }
}
