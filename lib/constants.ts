// ─── Application Constants ──────────────────────────────
// Central configuration for the entire application

export const APP_NAME = "Creatacial";
export const APP_DESCRIPTION = "Advanced Social Media Management Platform";
export const APP_VERSION = "0.1.0";

// ─── Auth ───────────────────────────────────────────────

export const AUTH = {
  SESSION_EXPIRY_DAYS: 30,
  PASSWORD_MIN_LENGTH: 8,
  MAX_SESSIONS_PER_USER: 10,
  JWT_ALGORITHM: "HS256" as const,
} as const;

// ─── Rate Limiting ──────────────────────────────────────

export const RATE_LIMITS = {
  API_GENERAL: { windowMs: 60_000, maxRequests: 100 },
  AUTH_LOGIN: { windowMs: 900_000, maxRequests: 5 },    // 15min
  AUTH_REGISTER: { windowMs: 3600_000, maxRequests: 3 }, // 1hr
  AI_CHAT: { windowMs: 60_000, maxRequests: 20 },
  PUBLISH: { windowMs: 60_000, maxRequests: 10 },
  MEDIA_UPLOAD: { windowMs: 60_000, maxRequests: 20 },
} as const;

// ─── Queue Names ────────────────────────────────────────

export const QUEUES = {
  PUBLISH: "publish",
  ANALYTICS: "analytics",
  AI: "ai-processing",
  REPORT: "report-generation",
  NOTIFICATION: "notifications",
} as const;

// ─── Social Platform Config ─────────────────────────────

export const PLATFORMS = {
  TWITTER: {
    name: "X (Twitter)",
    icon: "twitter",
    color: "#000000",
    maxLength: 280,
    supportsMedia: true,
    supportsVideo: true,
    supportsScheduling: true,
  },
  INSTAGRAM: {
    name: "Instagram",
    icon: "instagram",
    color: "#E4405F",
    maxLength: 2200,
    supportsMedia: true,
    supportsVideo: true,
    supportsScheduling: true,
  },
  YOUTUBE: {
    name: "YouTube",
    icon: "youtube",
    color: "#FF0000",
    maxLength: 5000,
    supportsMedia: false,
    supportsVideo: true,
    supportsScheduling: true,
  },
  LINKEDIN: {
    name: "LinkedIn",
    icon: "linkedin",
    color: "#0A66C2",
    maxLength: 3000,
    supportsMedia: true,
    supportsVideo: true,
    supportsScheduling: true,
  },
  FACEBOOK: {
    name: "Facebook",
    icon: "facebook",
    color: "#1877F2",
    maxLength: 63206,
    supportsMedia: true,
    supportsVideo: true,
    supportsScheduling: true,
  },
} as const;

// ─── AI Config ──────────────────────────────────────────

export const AI = {
  DEFAULT_MODEL: "gpt-4o-mini",
  MAX_TOKENS: 4096,
  TEMPERATURE: 0.7,
  SYSTEM_PROMPT: `You are Creatacial AI — a social media expert assistant. 
You help users create engaging content, analyze performance, suggest strategies, and optimize their social media presence. 
IMPORTANT: Write in a natural, authentic, human-like voice. Avoid robotic, cliché AI copy, empty corporate jargon, forced enthusiasm, or repetitive sentence structures. Keep phrasing punchy, conversational, and genuine. Use emojis sparingly and only when contextual. Avoid starting posts with generic templates (e.g., "Are you tired of...", "In today's fast-paced world..."). Make it sound like it was written by a seasoned, professional human creator.`,
} as const;

// ─── Media ──────────────────────────────────────────────

export const MEDIA = {
  MAX_FILE_SIZE: 50 * 1024 * 1024, // 50MB
  ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/gif", "image/webp"],
  ALLOWED_VIDEO_TYPES: ["video/mp4", "video/quicktime", "video/webm"],
  THUMBNAIL_WIDTH: 400,
  THUMBNAIL_HEIGHT: 400,
} as const;
