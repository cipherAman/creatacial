// ─── LinkedIn Provider ──────────────────────────────────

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

const API_BASE = "https://api.linkedin.com/v2";
const REST_API = "https://api.linkedin.com/rest";

export class LinkedInProvider extends BaseSocialProvider {
  readonly platform = "LINKEDIN";

  private clientId = process.env.LINKEDIN_CLIENT_ID || "";
  private clientSecret = process.env.LINKEDIN_CLIENT_SECRET || "";
  private redirectUri = process.env.LINKEDIN_REDIRECT_URI || "";

  async publish(accessToken: string, post: SocialPost): Promise<PublishResult> {
    // Get user URN first
    const profileRes = await fetch(`${API_BASE}/userinfo`, {
      headers: this._headers(accessToken),
    });
    if (!profileRes.ok) throw new PlatformError("LinkedIn", "Profile fetch failed");
    const profile = await profileRes.json();
    const authorUrn = `urn:li:person:${profile.sub}`;

    const body: Record<string, unknown> = {
      author: authorUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: post.content },
          shareMediaCategory: post.mediaUrls?.length ? "IMAGE" : "NONE",
        },
      },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    };

    const res = await fetch(`${API_BASE}/ugcPosts`, {
      method: "POST",
      headers: this._headers(accessToken),
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new PlatformError("LinkedIn", `Publish failed: ${res.status}`);
    const data = await res.json();
    const postId = data.id;

    return {
      platformPostId: postId,
      url: `https://www.linkedin.com/feed/update/${postId}`,
    };
  }

  async deletePost(accessToken: string, postId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/ugcPosts/${postId}`, {
      method: "DELETE",
      headers: this._headers(accessToken),
    });
    if (!res.ok) throw new PlatformError("LinkedIn", "Delete failed");
  }

  async getProfile(accessToken: string): Promise<ProfileData> {
    const res = await fetch(`${API_BASE}/userinfo`, {
      headers: this._headers(accessToken),
    });
    if (!res.ok) throw new PlatformError("LinkedIn", "Profile fetch failed");
    const data = await res.json();
    return {
      platformId: data.sub,
      username: data.email || data.sub,
      displayName: data.name || `${data.given_name} ${data.family_name}`,
      avatarUrl: data.picture,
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
    const res = await fetch(
      `${REST_API}/socialActions/${postId}`,
      { headers: { ...this._headers(accessToken), "LinkedIn-Version": "202401" } }
    );
    if (!res.ok) return { likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 };
    const data = await res.json();
    return {
      likes: data.likesSummary?.totalLikes ?? 0,
      comments: data.commentsSummary?.totalFirstLevelComments ?? 0,
      shares: 0,
      reach: 0,
      impressions: 0,
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenRefreshResult> {
    const res = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: this.clientId,
        client_secret: this.clientSecret,
      }),
    });
    if (!res.ok) throw new PlatformError("LinkedIn", "Token refresh failed");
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
      scope: "openid profile email w_member_social",
      state,
    });
    return `https://www.linkedin.com/oauth/v2/authorization?${params}`;
  }

  async exchangeCode(code: string) {
    const res = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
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
    if (!res.ok) throw new PlatformError("LinkedIn", "Code exchange failed");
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
