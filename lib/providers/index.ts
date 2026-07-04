// ─── Provider Factory ───────────────────────────────────
// Returns the correct provider for a given platform enum

import type { Platform } from "@/generated/prisma/client";
import { BaseSocialProvider } from "./base.provider";
import { TwitterProvider } from "./twitter.provider";
import { InstagramProvider } from "./instagram.provider";
import { YouTubeProvider } from "./youtube.provider";
import { LinkedInProvider } from "./linkedin.provider";
import { FacebookProvider } from "./facebook.provider";
import { AppError } from "@/lib/utils/errors";

// Registry of all providers
const providers: Partial<Record<Platform, BaseSocialProvider>> = {
  TWITTER: new TwitterProvider(),
  INSTAGRAM: new InstagramProvider(),
  YOUTUBE: new YouTubeProvider(),
  LINKEDIN: new LinkedInProvider(),
  FACEBOOK: new FacebookProvider(),
};

/**
 * Get the provider implementation for a platform.
 * Throws if the platform is not yet supported.
 */
export function getProvider(platform: Platform): BaseSocialProvider {
  const provider = providers[platform];
  if (!provider) {
    throw new AppError(
      `Platform ${platform} is not yet supported`,
      501,
      "PLATFORM_NOT_SUPPORTED"
    );
  }
  return provider;
}

/**
 * Get all supported platform names.
 */
export function getSupportedPlatforms(): Platform[] {
  return Object.keys(providers) as Platform[];
}

// Re-export types for convenience
export type { BaseSocialProvider } from "./base.provider";
export type {
  SocialPost,
  PublishResult,
  ProfileData,
  AnalyticsData,
  PostMetrics,
} from "./base.provider";
