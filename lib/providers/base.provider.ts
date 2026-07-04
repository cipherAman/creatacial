// ─── Base Social Provider ───────────────────────────────
// Abstract interface that ALL social platform providers must implement.
// One interface for all platforms — makes adding new providers trivial.

export interface SocialPost {
  content: string;
  mediaUrls?: string[];
  metadata?: Record<string, unknown>;
}

export interface PublishResult {
  platformPostId: string;
  url: string;
  metadata?: Record<string, unknown>;
}

export interface ProfileData {
  platformId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  followers: number;
  following: number;
  totalPosts: number;
  metadata?: Record<string, unknown>;
}

export interface AnalyticsData {
  followers: number;
  following: number;
  totalPosts: number;
  engagement: number;
  reach: number;
  impressions: number;
  clicks?: number;
  shares?: number;
}

export interface PostMetrics {
  likes: number;
  comments: number;
  shares: number;
  reach: number;
  impressions: number;
}

export interface TokenRefreshResult {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
}

export interface OAuthConfig {
  authUrl: string;
  tokenUrl: string;
  clientId: string;
  clientSecret: string;
  scopes: string[];
  redirectUri: string;
}

/**
 * Abstract base class for all social media providers.
 * Implement this interface to add support for a new platform.
 */
export abstract class BaseSocialProvider {
  abstract readonly platform: string;

  /** Publish a post to this platform */
  abstract publish(accessToken: string, post: SocialPost): Promise<PublishResult>;

  /** Delete a post from this platform */
  abstract deletePost(accessToken: string, postId: string): Promise<void>;

  /** Get the authenticated user's profile */
  abstract getProfile(accessToken: string): Promise<ProfileData>;

  /** Get account analytics/metrics */
  abstract getAnalytics(accessToken: string): Promise<AnalyticsData>;

  /** Get metrics for a specific post */
  abstract getPostMetrics(accessToken: string, postId: string): Promise<PostMetrics>;

  /** Refresh an expired access token */
  abstract refreshToken(refreshToken: string): Promise<TokenRefreshResult>;

  /** Get OAuth authorization URL */
  abstract getAuthUrl(state: string): string;

  /** Exchange OAuth code for tokens */
  abstract exchangeCode(code: string): Promise<TokenRefreshResult & { profile: ProfileData }>;

  /** Set redirect URI dynamically */
  setRedirectUri(uri: string) {
    (this as any).redirectUri = uri;
  }
}
