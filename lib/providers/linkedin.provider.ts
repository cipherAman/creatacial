// ─── LinkedIn Provider ──────────────────────────────────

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

const API_BASE = "https://api.linkedin.com/v2";
const REST_API = "https://api.linkedin.com/rest";

export class LinkedInProvider extends BaseSocialProvider {
  readonly platform = "LINKEDIN";

  private clientId = process.env.LINKEDIN_CLIENT_ID || "";
  private clientSecret = process.env.LINKEDIN_CLIENT_SECRET || "";
  private redirectUri = process.env.LINKEDIN_REDIRECT_URI || "";

  private async uploadMedia(
    accessToken: string,
    authorUrn: string,
    mediaUrl: string,
    isVideo: boolean
  ): Promise<string> {
    const mediaRes = await fetch(mediaUrl);
    if (!mediaRes.ok) throw new Error("Failed to download media from URL");
    const mediaBuffer = await mediaRes.arrayBuffer();

    const registerBody = {
      registerUploadRequest: {
        recipes: [
          isVideo
            ? "urn:li:digitalmediaRecipe:feedshare-video"
            : "urn:li:digitalmediaRecipe:feedshare-image",
        ],
        owner: authorUrn,
        serviceRelationships: [
          {
            relationshipType: "OWNER",
            identifier: "urn:li:userGeneratedContent",
          },
        ],
      },
    };

    const registerRes = await fetch(`${API_BASE}/assets?action=registerUpload`, {
      method: "POST",
      headers: this._headers(accessToken),
      body: JSON.stringify(registerBody),
    });

    if (!registerRes.ok) {
      const err = await registerRes.text();
      throw new Error(`Failed to register upload: ${err}`);
    }

    const registerData = await registerRes.json();
    const uploadUrl =
      registerData.value.uploadMechanism["com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest"]
        .uploadUrl;
    const assetUrn = registerData.value.asset;

    const uploadRes = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/octet-stream",
      },
      body: mediaBuffer,
    });

    if (!uploadRes.ok) {
      const err = await uploadRes.text();
      throw new Error(`Failed to upload media binary: ${err}`);
    }

    return assetUrn;
  }

  async publish(accessToken: string, post: SocialPost): Promise<PublishResult> {
    const profileRes = await fetch(`${API_BASE}/userinfo`, {
      headers: this._headers(accessToken),
    });
    if (!profileRes.ok) throw new PlatformError("LinkedIn", "Profile fetch failed");
    const profile = await profileRes.json();
    const authorUrn = `urn:li:person:${profile.sub}`;

    let shareMediaCategory = "NONE";
    let mediaList: Array<{
      status: string;
      description: { text: string };
      media: string;
      title: { text: string };
    }> = [];

    if (post.mediaUrls && post.mediaUrls.length > 0) {
      const hasVideo = post.mediaUrls.some(isVideoMediaUrl);
      shareMediaCategory = hasVideo ? "VIDEO" : "IMAGE";

      try {
        const assetUrns = await Promise.all(
          post.mediaUrls.map((url) =>
            this.uploadMedia(accessToken, authorUrn, url, isVideoMediaUrl(url))
          )
        );
        mediaList = assetUrns.map((assetUrn) => ({
          status: "READY",
          description: { text: "Uploaded media" },
          media: assetUrn,
          title: { text: "Media" },
        }));
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : "Upload failed";
        console.error("[LinkedIn] Media upload error:", msg);
        throw new PlatformError("LinkedIn", `Failed to upload media: ${msg}`);
      }
    }

    const body: Record<string, unknown> = {
      author: authorUrn,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: post.content },
          shareMediaCategory,
          ...(mediaList.length > 0 ? { media: mediaList } : {}),
        },
      },
      visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
    };

    const res = await fetch(`${API_BASE}/ugcPosts`, {
      method: "POST",
      headers: this._headers(accessToken),
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const errorText = await res.text();
      throw new PlatformError("LinkedIn", `Publish failed: ${res.status} - ${errorText}`);
    }
    const data = await res.json();
    const postId = data.id;

    return {
      platformPostId: postId,
      url: `https://www.linkedin.com/feed/update/${postId}`,
    };
  }

  async deletePost(accessToken: string, postId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/ugcPosts/${encodeURIComponent(postId)}`, {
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
    const res = await fetch(`${REST_API}/socialActions/${encodeURIComponent(postId)}`, {
      headers: { ...this._headers(accessToken), "LinkedIn-Version": "202501" },
    });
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
      expiresAt: safeExpiresAt(data.expires_in, 5184000),
    };
  }

  getAuthUrl(state: string, redirectUri?: string): string {
    const params = new URLSearchParams({
      response_type: "code",
      client_id: this.clientId,
      redirect_uri: redirectUri ?? this.redirectUri,
      state,
    });
    return `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}&scope=openid%20profile%20email%20w_member_social`;
  }

  async exchangeCode(code: string, redirectUri?: string) {
    const res = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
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
    if (!res.ok) throw new PlatformError("LinkedIn", "Code exchange failed");
    const tokens = await res.json();
    const profile = await this.getProfile(tokens.access_token);
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: safeExpiresAt(tokens.expires_in, 5184000),
      profile,
    };
  }

  private _headers(token: string) {
    return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  }
}
