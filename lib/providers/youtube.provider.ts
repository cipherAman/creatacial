// ─── YouTube Provider ───────────────────────────────────

import {
  BaseSocialProvider,
  safeExpiresAt,
  type SocialPost,
  type PublishResult,
  type ProfileData,
  type AnalyticsData,
  type PostMetrics,
  type TokenRefreshResult,
} from "./base.provider";
import { PlatformError } from "@/lib/utils/errors";

const API_BASE = "https://www.googleapis.com/youtube/v3";

export class YouTubeProvider extends BaseSocialProvider {
  readonly platform = "YOUTUBE";

  private clientId = process.env.YOUTUBE_CLIENT_ID || "";
  private clientSecret = process.env.YOUTUBE_CLIENT_SECRET || "";
  private redirectUri = process.env.YOUTUBE_REDIRECT_URI || "";

  async publish(accessToken: string, post: SocialPost): Promise<PublishResult> {
    const videoUrl = post.mediaUrls?.[0];
    if (!videoUrl) {
      throw new PlatformError("YouTube", "A video URL is required to upload to YouTube.");
    }

    try {
      // Fetch the video file content from storage (Cloudinary or local)
      const response = await fetch(videoUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch video file from URL: ${videoUrl}`);
      }
      const videoBlob = await response.blob();

      // YouTube API upload metadata
      const metadata = {
        snippet: {
          title: (post.metadata?.title as string) || "My Uploaded Video",
          description: post.content || "",
          categoryId: (post.metadata?.categoryId as string) || "22", // People & Blogs
          tags: (post.metadata?.tags as string[]) || [],
        },
        status: {
          privacyStatus: (post.metadata?.privacyStatus as string) || "public",
        },
      };

      // Construct multipart upload boundary
      const boundary = "boundary_youtube_upload";
      const metadataPart = [
        `--${boundary}`,
        "Content-Type: application/json; charset=UTF-8",
        "",
        JSON.stringify(metadata),
        "",
      ].join("\r\n");

      const arrayBuffer = await videoBlob.arrayBuffer();
      const videoBuffer = Buffer.from(arrayBuffer);

      const headerPart = Buffer.from(metadataPart);
      const mediaHeader = Buffer.from([
        `--${boundary}`,
        "Content-Type: video/*",
        "",
        "",
      ].join("\r\n"));
      const footerPart = Buffer.from(`\r\n--${boundary}--`);

      const body = Buffer.concat([
        headerPart,
        mediaHeader,
        videoBuffer,
        footerPart,
      ]);

      const res = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": `multipart/related; boundary=${boundary}`,
          "Content-Length": body.length.toString(),
        },
        body,
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`YouTube API returned error: ${res.statusText} - ${errText}`);
      }

      const data = await res.json();
      return {
        platformPostId: data.id,
        url: `https://www.youtube.com/watch?v=${data.id}`,
        metadata: data,
      };
    } catch (error: any) {
      throw new PlatformError("YouTube", `Upload failed: ${error.message}`);
    }
  }

  async deletePost(accessToken: string, postId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/videos?id=${encodeURIComponent(postId)}`, {
      method: "DELETE",
      headers: this._headers(accessToken),
    });
    if (!res.ok) throw new PlatformError("YouTube", "Delete failed");
  }

  async getProfile(accessToken: string): Promise<ProfileData> {
    const res = await fetch(
      `${API_BASE}/channels?part=snippet,statistics&mine=true`,
      { headers: this._headers(accessToken) }
    );
    if (!res.ok) throw new PlatformError("YouTube", "Profile fetch failed");
    const data = await res.json();
    const ch = data.items?.[0];
    if (!ch) throw new PlatformError("YouTube", "No channel found");
    return {
      platformId: ch.id,
      username: ch.snippet.customUrl || ch.snippet.title,
      displayName: ch.snippet.title,
      avatarUrl: ch.snippet.thumbnails?.default?.url,
      followers: parseInt(ch.statistics.subscriberCount || "0"),
      following: 0,
      totalPosts: parseInt(ch.statistics.videoCount || "0"),
    };
  }

  async getAnalytics(accessToken: string): Promise<AnalyticsData> {
    const profile = await this.getProfile(accessToken);
    // YouTube Analytics API requires a separate scope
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
    const res = await fetch(
      `${API_BASE}/videos?part=statistics&id=${encodeURIComponent(postId)}`,
      { headers: this._headers(accessToken) }
    );
    if (!res.ok) throw new PlatformError("YouTube", "Metrics fetch failed");
    const data = await res.json();
    const stats = data.items?.[0]?.statistics ?? {};
    return {
      likes: parseInt(stats.likeCount || "0"),
      comments: parseInt(stats.commentCount || "0"),
      shares: 0,
      reach: parseInt(stats.viewCount || "0"),
      impressions: parseInt(stats.viewCount || "0"),
    };
  }

  async refreshToken(refreshToken: string): Promise<TokenRefreshResult> {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: this.clientId,
        client_secret: this.clientSecret,
      }),
    });
    if (!res.ok) throw new PlatformError("YouTube", "Token refresh failed");
    const data = await res.json();
    return {
      accessToken: data.access_token,
      expiresAt: safeExpiresAt(data.expires_in, 3600),
    };
  }

  getAuthUrl(state: string, redirectUri?: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: redirectUri ?? this.redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/yt-analytics.readonly",
      access_type: "offline",
      prompt: "consent",
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  }

  async exchangeCode(code: string, redirectUri?: string) {
    const res = await fetch("https://oauth2.googleapis.com/token", {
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
    if (!res.ok) throw new PlatformError("YouTube", "Code exchange failed");
    const tokens = await res.json();
    const profile = await this.getProfile(tokens.access_token);
    return {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      expiresAt: safeExpiresAt(tokens.expires_in, 3600),
      profile,
    };
  }

  private _headers(token: string) {
    return { Authorization: `Bearer ${token}`, Accept: "application/json" };
  }
}
