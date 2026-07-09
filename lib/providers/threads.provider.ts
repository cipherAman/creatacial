// ─── Threads Provider ─────────────────────────────────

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

const API_BASE = "https://graph.threads.net/v1.0";

export class ThreadsProvider extends BaseSocialProvider {
  readonly platform = "THREADS";

  private clientId = process.env.THREADS_CLIENT_ID || "";
  private clientSecret = process.env.THREADS_CLIENT_SECRET || "";
  private redirectUri = process.env.THREADS_REDIRECT_URI || "";

  async publish(accessToken: string, post: SocialPost): Promise<PublishResult> {
    const res = await fetch(`${API_BASE}/me/threads`, {
      method: "POST",
      headers: this._headers(accessToken),
      body: JSON.stringify({ text: post.content, media_type: "TEXT" }),
    });
    if (!res.ok) throw new PlatformError("Threads", `Publish failed: ${res.status}`);
    const data = await res.json();
    return {
      platformPostId: data.id,
      url: `https://threads.net/t/${data.id}`,
    };
  }

  async deletePost(accessToken: string, postId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/${postId}`, {
      method: "DELETE",
      headers: this._headers(accessToken),
    });
    if (!res.ok) throw new PlatformError("Threads", `Delete failed: ${res.status}`);
  }

  async getProfile(accessToken: string): Promise<ProfileData> {
    const res = await fetch(`${API_BASE}/me?fields=id,username,name,threads_profile_picture_url`, {
      headers: this._headers(accessToken),
    });
    if (!res.ok) throw new PlatformError("Threads", "Profile fetch failed");
    const data = await res.json();
    return {
      platformId: data.id,
      username: data.username,
      displayName: data.name,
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
    const res = await fetch(`${API_BASE}/${postId}?fields=likes,replies,shares`, {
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
    const res = await fetch("https://graph.threads.net/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: this.clientId,
      }),
    });
    if (!res.ok) throw new PlatformError("Threads", "Token refresh failed");
    const data = await res.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: new Date(Date.now() + data.expires_in * 1000),
    };
  }

  getAuthUrl(state: string): string {
    const params = new URLSearchParams({
      response_type: "code",
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      scope: "threads_basic,threads_content_publish",
      state,
    });
    return `https://threads.net/oauth/authorize?${params}`;
  }

  async exchangeCode(code: string) {
    const res = await fetch("https://graph.threads.net/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        redirect_uri: this.redirectUri,
      }),
    });
    if (!res.ok) throw new PlatformError("Threads", "Code exchange failed");
    const tokens = await res.json();
    const profile = await this.getProfile(tokens.access_token);
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      profile,
    };
  }

  private _headers(token: string) {
    return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  }
}
