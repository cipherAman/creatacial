// ─── Facebook Provider ──────────────────────────────────

import {
  BaseSocialProvider,
  isVideoMediaUrl,
  safeExpiresAt,
  type SocialPost,
  type PublishResult,
  type ProfileData,
  type AnalyticsData,
  type PostMetrics,
  type TokenRefreshResult,
} from "./base.provider";
import { PlatformError } from "@/lib/utils/errors";

const GRAPH_API = "https://graph.facebook.com/v21.0";

export class FacebookProvider extends BaseSocialProvider {
  readonly platform = "FACEBOOK";

  private clientId = process.env.FACEBOOK_APP_ID || "";
  private clientSecret = process.env.FACEBOOK_APP_SECRET || "";
  private redirectUri = process.env.FACEBOOK_REDIRECT_URI || "";

  async publish(accessToken: string, post: SocialPost): Promise<PublishResult> {
    const mediaUrl = post.mediaUrls?.[0];
    const isVideo = Boolean(mediaUrl && isVideoMediaUrl(mediaUrl));
    const endpoint = mediaUrl
      ? isVideo
        ? `${GRAPH_API}/me/videos`
        : `${GRAPH_API}/me/photos`
      : `${GRAPH_API}/me/feed`;

    const body: Record<string, string> = {
      access_token: accessToken,
      ...(isVideo ? { description: post.content } : { message: post.content }),
    };
    if (mediaUrl) {
      if (isVideo) body.file_url = mediaUrl;
      else body.url = mediaUrl;
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new PlatformError("Facebook", `Publish failed: ${res.status} - ${errBody}`);
    }
    const data = await res.json();
    const id = data.id || data.post_id;
    return {
      platformPostId: id,
      url: `https://facebook.com/${id}`,
    };
  }

  async deletePost(accessToken: string, postId: string): Promise<void> {
    const params = new URLSearchParams({ access_token: accessToken });
    const res = await fetch(`${GRAPH_API}/${encodeURIComponent(postId)}?${params}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new PlatformError("Facebook", "Delete failed");
  }

  async getProfile(accessToken: string): Promise<ProfileData> {
    const meParams = new URLSearchParams({
      fields: "id,name,email,picture.type(large)",
      access_token: accessToken,
    });
    const pagesParams = new URLSearchParams({
      fields: "id,name,fan_count",
      access_token: accessToken,
    });

    const [res, pagesRes] = await Promise.all([
      fetch(`${GRAPH_API}/me?${meParams}`),
      fetch(`${GRAPH_API}/me/accounts?${pagesParams}`).catch(() => null),
    ]);

    if (!res.ok) {
      const errorText = await res.text();
      throw new PlatformError("Facebook", `Profile fetch failed: ${errorText}`);
    }
    const data = await res.json();

    let followers = 0;
    if (pagesRes?.ok) {
      const pages = await pagesRes.json();
      followers =
        pages.data?.reduce(
          (sum: number, p: { fan_count?: number }) => sum + (p.fan_count ?? 0),
          0
        ) ?? 0;
    }

    return {
      platformId: data.id,
      username: data.email || data.id,
      displayName: data.name,
      avatarUrl: data.picture?.data?.url,
      followers,
      following: 0,
      totalPosts: 0,
    };
  }

  async getAnalytics(accessToken: string): Promise<AnalyticsData> {
    const profile = await this.getProfile(accessToken);
    return {
      followers: profile.followers,
      following: 0,
      totalPosts: profile.totalPosts,
      engagement: 0,
      reach: 0,
      impressions: 0,
    };
  }

  async getPostMetrics(accessToken: string, postId: string): Promise<PostMetrics> {
    const params = new URLSearchParams({
      fields: "likes.summary(true),comments.summary(true),shares",
      access_token: accessToken,
    });
    const res = await fetch(`${GRAPH_API}/${encodeURIComponent(postId)}?${params}`);
    if (!res.ok) return { likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 };
    const data = await res.json();
    return {
      likes: data.likes?.summary?.total_count ?? 0,
      comments: data.comments?.summary?.total_count ?? 0,
      shares: data.shares?.count ?? 0,
      reach: 0,
      impressions: 0,
    };
  }

  async refreshToken(currentToken: string): Promise<TokenRefreshResult> {
    const params = new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: this.clientId,
      client_secret: this.clientSecret,
      fb_exchange_token: currentToken,
    });
    const res = await fetch(`${GRAPH_API}/oauth/access_token?${params}`);
    if (!res.ok) throw new PlatformError("Facebook", "Token refresh failed");
    const data = await res.json();
    return {
      accessToken: data.access_token,
      expiresAt: safeExpiresAt(data.expires_in, 5184000),
    };
  }

  getAuthUrl(state: string, redirectUri?: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: redirectUri ?? this.redirectUri,
      scope: "public_profile,pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish",
      response_type: "code",
      state,
    });
    return `https://www.facebook.com/v21.0/dialog/oauth?${params}`;
  }

  async exchangeCode(code: string, redirectUri?: string) {
    const tokenParams = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      redirect_uri: redirectUri ?? this.redirectUri,
      code,
    });
    const res = await fetch(`${GRAPH_API}/oauth/access_token?${tokenParams}`);
    if (!res.ok) {
      const errBody = await res.text();
      throw new PlatformError("Facebook", `Code exchange failed: ${errBody}`);
    }
    const tokens = await res.json();
    const userAccessToken: string = tokens.access_token;

    const pagesParams = new URLSearchParams({
      fields: "id,name,access_token,fan_count,picture.type(large)",
      access_token: userAccessToken,
    });
    const pagesRes = await fetch(`${GRAPH_API}/me/accounts?${pagesParams}`);
    if (!pagesRes.ok) {
      const errBody = await pagesRes.text();
      throw new PlatformError("Facebook", `Failed to fetch managed Pages: ${errBody}`);
    }

    const pages = await pagesRes.json();
    if (!pages.data || pages.data.length === 0) {
      throw new PlatformError(
        "Facebook",
        "No Facebook Pages found. You must have a Facebook Page to publish via the API."
      );
    }

    const page = pages.data[0];
    const profile: ProfileData = {
      platformId: page.id,
      username: page.id,
      displayName: page.name,
      avatarUrl: page.picture?.data?.url,
      followers: page.fan_count || 0,
      following: 0,
      totalPosts: 0,
    };

    return {
      accessToken: page.access_token || userAccessToken,
      refreshToken: page.access_token || userAccessToken,
      expiresAt: safeExpiresAt(tokens.expires_in, 5184000),
      profile,
    };
  }
}
