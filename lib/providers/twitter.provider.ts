// ─── Twitter/X Provider ─────────────────────────────────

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

const API_BASE = "https://api.twitter.com/2";

export class TwitterProvider extends BaseSocialProvider {
  readonly platform = "TWITTER";

  private clientId = process.env.TWITTER_CLIENT_ID || "";
  private clientSecret = process.env.TWITTER_CLIENT_SECRET || "";
  private redirectUri = process.env.TWITTER_REDIRECT_URI || "";

  async publish(accessToken: string, post: SocialPost): Promise<PublishResult> {
    const res = await fetch(`${API_BASE}/tweets`, {
      method: "POST",
      headers: this._headers(accessToken),
      body: JSON.stringify({ text: post.content }),
    });
    if (!res.ok) throw new PlatformError("Twitter", `Publish failed: ${res.status}`);
    const data = await res.json();
    return {
      platformPostId: data.data.id,
      url: `https://x.com/i/status/${data.data.id}`,
    };
  }

  async deletePost(accessToken: string, postId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/tweets/${postId}`, {
      method: "DELETE",
      headers: this._headers(accessToken),
    });
    if (!res.ok) throw new PlatformError("Twitter", `Delete failed: ${res.status}`);
  }

  async getProfile(accessToken: string): Promise<ProfileData> {
    const res = await fetch(`${API_BASE}/users/me?user.fields=profile_image_url,public_metrics`, {
      headers: this._headers(accessToken),
    });
    if (!res.ok) throw new PlatformError("Twitter", "Profile fetch failed");
    const { data } = await res.json();
    return {
      platformId: data.id,
      username: data.username,
      displayName: data.name,
      avatarUrl: data.profile_image_url,
      followers: data.public_metrics?.followers_count ?? 0,
      following: data.public_metrics?.following_count ?? 0,
      totalPosts: data.public_metrics?.tweet_count ?? 0,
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
    const res = await fetch(`${API_BASE}/tweets/${postId}?tweet.fields=public_metrics`, {
      headers: this._headers(accessToken),
    });
    if (!res.ok) throw new PlatformError("Twitter", "Metrics fetch failed");
    const { data } = await res.json();
    const m = data.public_metrics ?? {};
    return {
      likes: m.like_count ?? 0,
      comments: m.reply_count ?? 0,
      shares: m.retweet_count ?? 0,
      reach: 0,
      impressions: m.impression_count ?? 0,
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenRefreshResult> {
    const res = await fetch("https://api.twitter.com/2/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: this.clientId,
      }),
    });
    if (!res.ok) throw new PlatformError("Twitter", "Token refresh failed");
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
      scope: "tweet.read tweet.write users.read offline.access",
      state,
      code_challenge: "challenge",
      code_challenge_method: "plain",
    });
    return `https://twitter.com/i/oauth2/authorize?${params}`;
  }

  async exchangeCode(code: string) {
    const res = await fetch("https://api.twitter.com/2/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: this.clientId,
        redirect_uri: this.redirectUri,
        code_verifier: "challenge",
      }),
    });
    if (!res.ok) throw new PlatformError("Twitter", "Code exchange failed");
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
