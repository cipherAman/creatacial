// ─── Facebook Provider ──────────────────────────────────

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

const GRAPH_API = "https://graph.facebook.com/v21.0";

export class FacebookProvider extends BaseSocialProvider {
  readonly platform = "FACEBOOK";

  private clientId = process.env.FACEBOOK_APP_ID || "";
  private clientSecret = process.env.FACEBOOK_APP_SECRET || "";
  private redirectUri = process.env.FACEBOOK_REDIRECT_URI || "";

  async publish(accessToken: string, post: SocialPost): Promise<PublishResult> {
    const endpoint = post.mediaUrls?.length
      ? `${GRAPH_API}/me/photos`
      : `${GRAPH_API}/me/feed`;

    const body: Record<string, string> = {
      message: post.content,
      access_token: accessToken,
    };
    if (post.mediaUrls?.length) body.url = post.mediaUrls[0]!;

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
    return {
      platformPostId: data.id || data.post_id,
      url: `https://facebook.com/${data.id || data.post_id}`,
    };
  }

  async deletePost(accessToken: string, postId: string): Promise<void> {
    const res = await fetch(`${GRAPH_API}/${postId}?access_token=${accessToken}`, {
      method: "DELETE",
    });
    if (!res.ok) throw new PlatformError("Facebook", "Delete failed");
  }

  async getProfile(accessToken: string): Promise<ProfileData> {
    const res = await fetch(
      `${GRAPH_API}/me?fields=id,name,email,picture.type(large)&access_token=${accessToken}`
    );
    if (!res.ok) {
      const errorText = await res.text();
      throw new PlatformError("Facebook", `Profile fetch failed: ${errorText}`);
    }
    const data = await res.json();

    let followers = 0;

    // Get page likes / followers if this is a user token
    if (followers === 0) {
      try {
        const pagesRes = await fetch(
          `${GRAPH_API}/me/accounts?fields=id,name,fan_count&access_token=${accessToken}`
        );
        if (pagesRes.ok) {
          const pages = await pagesRes.json();
          followers = pages.data?.reduce((sum: number, p: { fan_count?: number }) => sum + (p.fan_count ?? 0), 0) ?? 0;
        }
      } catch { /* ignore */ }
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
    const res = await fetch(
      `${GRAPH_API}/${postId}?fields=likes.summary(true),comments.summary(true),shares&access_token=${accessToken}`
    );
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
    // Facebook uses long-lived token exchange
    const res = await fetch(
      `${GRAPH_API}/oauth/access_token?grant_type=fb_exchange_token&client_id=${this.clientId}&client_secret=${this.clientSecret}&fb_exchange_token=${currentToken}`
    );
    if (!res.ok) throw new PlatformError("Facebook", "Token refresh failed");
    const data = await res.json();
    return {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + (data.expires_in || 5184000) * 1000),
    };
  }

  getAuthUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      scope: "public_profile,pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish",
      response_type: "code",
      state,
    });
    return `https://www.facebook.com/v21.0/dialog/oauth?${params}`;
  }

  async exchangeCode(code: string) {
    const res = await fetch(
      `${GRAPH_API}/oauth/access_token?client_id=${this.clientId}&client_secret=${this.clientSecret}&redirect_uri=${encodeURIComponent(this.redirectUri)}&code=${code}`
    );
    if (!res.ok) {
      const errBody = await res.text();
      throw new PlatformError("Facebook", `Code exchange failed: ${errBody}`);
    }
    const tokens = await res.json();
    const userAccessToken = tokens.access_token;
    
    let accessToken = userAccessToken;
    let profile = await this.getProfile(userAccessToken);

    try {
      const pagesRes = await fetch(
        `${GRAPH_API}/me/accounts?fields=id,name,access_token,fan_count,picture.type(large)&access_token=${userAccessToken}`
      );
      if (pagesRes.ok) {
        const pages = await pagesRes.json();
        if (pages.data && pages.data.length > 0) {
          const page = pages.data[0];
          accessToken = page.access_token;
          profile = {
            platformId: page.id,
            username: page.id,
            displayName: page.name,
            avatarUrl: page.picture?.data?.url || profile.avatarUrl,
            followers: page.fan_count || 0,
            following: 0,
            totalPosts: 0,
          };
        } else {
          throw new PlatformError("Facebook", "No Facebook Pages found. You must have a Facebook Page to publish via the API.");
        }
      }
    } catch (err: any) {
      if (err instanceof PlatformError) throw err;
      /* ignore network errors for now */
    }

    return {
      accessToken,
      refreshToken: accessToken, // FB uses long-lived tokens
      expiresAt: new Date(Date.now() + (tokens.expires_in || 5184000) * 1000),
      profile,
    };
  }
}
