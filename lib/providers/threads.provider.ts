// ─── Threads Provider ─────────────────────────────────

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

const API_BASE = "https://graph.threads.net/v1.0";

export class ThreadsProvider extends BaseSocialProvider {
  readonly platform = "THREADS";

  private clientId = process.env.THREADS_CLIENT_ID || "";
  private clientSecret = process.env.THREADS_CLIENT_SECRET || "";
  private redirectUri = process.env.THREADS_REDIRECT_URI || "";

  async publish(accessToken: string, post: SocialPost): Promise<PublishResult> {
    const mediaUrl = post.mediaUrls?.[0];
    const containerPayload: Record<string, string> = {
      text: post.content,
      media_type: mediaUrl ? (isVideoMediaUrl(mediaUrl) ? "VIDEO" : "IMAGE") : "TEXT",
    };
    if (mediaUrl) {
      if (containerPayload.media_type === "VIDEO") {
        containerPayload.video_url = mediaUrl;
      } else {
        containerPayload.image_url = mediaUrl;
      }
    }

    // Step 1: Create container
    const containerRes = await fetch(`${API_BASE}/me/threads`, {
      method: "POST",
      headers: this._headers(accessToken),
      body: JSON.stringify(containerPayload),
    });
    if (!containerRes.ok) {
      const errBody = await containerRes.text();
      throw new PlatformError("Threads", `Container creation failed: ${containerRes.status} - ${errBody}`);
    }
    const { id: creationId } = await containerRes.json();

    // Step 2: Publish container
    const publishRes = await fetch(`${API_BASE}/me/threads_publish`, {
      method: "POST",
      headers: this._headers(accessToken),
      body: JSON.stringify({ creation_id: creationId }),
    });
    if (!publishRes.ok) {
      const errBody = await publishRes.text();
      throw new PlatformError("Threads", `Publish failed: ${publishRes.status} - ${errBody}`);
    }
    const published = await publishRes.json();
    const postId = published.id || creationId;

    return {
      platformPostId: postId,
      url: `https://threads.net/t/${postId}`,
    };
  }

  async deletePost(accessToken: string, postId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(postId)}`, {
      method: "DELETE",
      headers: this._headers(accessToken),
    });
    if (!res.ok) throw new PlatformError("Threads", `Delete failed: ${res.status}`);
  }

  async getProfile(accessToken: string): Promise<ProfileData> {
    const res = await fetch(`${API_BASE}/me?fields=id,username,name,threads_profile_picture_url`, {
      headers: this._headers(accessToken),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new PlatformError("Threads", `Profile fetch failed: ${errBody}`);
    }
    const data = await res.json();
    return {
      platformId: data.id,
      username: data.username,
      displayName: data.name || data.username,
      avatarUrl: data.threads_profile_picture_url,
      followers: 0,
      following: 0,
      totalPosts: 0,
    };
  }

  async getAnalytics(accessToken: string): Promise<AnalyticsData> {
    const profile = await this.getProfile(accessToken);
    return {
      followers: profile.followers,
      following: profile.following,
      totalPosts: profile.totalPosts,
      engagement: 0,
      reach: 0,
      impressions: 0,
    };
  }

  async getPostMetrics(accessToken: string, postId: string): Promise<PostMetrics> {
    const res = await fetch(`${API_BASE}/${encodeURIComponent(postId)}?fields=likes,replies,shares`, {
      headers: this._headers(accessToken),
    });
    if (!res.ok) throw new PlatformError("Threads", "Metrics fetch failed");
    const data = await res.json();
    return {
      likes: data.likes ?? 0,
      comments: data.replies ?? 0,
      shares: data.shares ?? 0,
      reach: 0,
      impressions: 0,
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenRefreshResult> {
    const params = new URLSearchParams({
      grant_type: "th_refresh_token",
      access_token: refreshToken,
    });
    const res = await fetch(`https://graph.threads.net/refresh_access_token?${params}`);
    if (!res.ok) throw new PlatformError("Threads", "Token refresh failed");
    const data = await res.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.access_token,
      expiresAt: safeExpiresAt(data.expires_in, 5184000),
    };
  }

  getAuthUrl(state: string, redirectUri?: string): string {
    const params = new URLSearchParams({
      response_type: "code",
      client_id: this.clientId,
      redirect_uri: redirectUri ?? this.redirectUri,
      scope: "threads_basic,threads_content_publish",
      state,
    });
    return `https://threads.net/oauth/authorize?${params}`;
  }

  async exchangeCode(code: string, redirectUri?: string) {
    const res = await fetch("https://graph.threads.net/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: redirectUri ?? this.redirectUri,
      }),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new PlatformError("Threads", `Code exchange failed: ${errBody}`);
    }
    const tokens = await res.json();
    const profile = await this.getProfile(tokens.access_token);
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || tokens.access_token,
      expiresAt: safeExpiresAt(tokens.expires_in, 3600),
      profile,
    };
  }

  private _headers(token: string) {
    return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  }
}
