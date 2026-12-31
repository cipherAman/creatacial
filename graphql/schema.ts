// ─── GraphQL Schema ─────────────────────────────────────
// Thin layer — all business logic lives in services.
// Resolvers only validate input and delegate to the service layer.

import { createSchema } from "graphql-yoga";
import { AuthService } from "@/lib/services/auth.service";
import { AnalyticsService } from "@/lib/services/analytics.service";
import { AiService } from "@/lib/services/ai.service";
import { SocialService } from "@/lib/services/social.service";
import { NotificationService } from "@/lib/services/notification.service";
import { WorkspaceService } from "@/lib/services/workspace.service";
import { BillingService } from "@/lib/services/billing.service";
import { MediaService } from "@/lib/services/media.service";
import { EmailService } from "@/lib/services/email.service";
import { prisma } from "@/lib/prisma";
import { enqueuePublishBatch, enqueueAnalytics } from "@/lib/queues";
import { getProvider } from "@/lib/providers/index";
import { requireAuth, type GqlContext } from "./context";
import {
  AuthorizationError,
  LimitExceededError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { validateEmail } from "@/lib/utils/validators";
import type { PostStatus, Role } from "@/generated/prisma/client";

const ALLOWED_CREATE_POST_STATUSES = new Set(["DRAFT", "SCHEDULED", "QUEUED", "PUBLISHED"]);
const ALLOWED_INVITE_ROLES = new Set<Role>(["OWNER", "ADMIN", "EDITOR", "MEMBER", "VIEWER"]);

export const schema = createSchema<GqlContext>({
  typeDefs: /* GraphQL */ `
    type Query {
      me: User
      dashboardStats: DashboardStats
      followerTimeSeries(days: Int): [TimeSeriesPoint!]!
      performanceTimeSeries(days: Int): [PerformancePoint!]!
      accountAnalytics(accountId: String!, days: Int): AccountAnalytics
      notifications(unreadOnly: Boolean, limit: Int): [Notification!]!
      unreadNotificationCount: Int!
      aiChats: [AiChatPreview!]!
      aiChatMessages(chatId: String!): [AiMessage!]!
      aiSuggestions: [String!]!
      workspaces: [WorkspaceMembership!]!
      plans: [Plan!]!
      socialAccounts(noCache: Boolean): [SocialAccount!]!
      posts(status: String, limit: Int, offset: Int): [Post!]!
      post(id: String!): Post
      mediaAssets(limit: Int, offset: Int): [MediaAsset!]!
      scheduledPosts(limit: Int): [Post!]!
      workspaceMembers: [WorkspaceMemberInfo!]!
    }

    type Mutation {
      register(email: String!, password: String!, name: String!): AuthPayload!
      login(email: String!, password: String!): AuthPayload!
      logout: Boolean!
      updateProfile(name: String, avatarUrl: String): User!
      updatePassword(currentPassword: String!, newPassword: String!): Boolean!
      markNotificationRead(id: String!): Boolean!
      markAllNotificationsRead: Boolean!
      aiChat(message: String!, chatId: String): AiChatResponse!
      deleteAiChat(chatId: String!): Boolean!
      aiGenerateContent(prompt: String!, platform: String, tone: String): String!
      aiSuggestHashtags(content: String!, platform: String): [String!]!
      createWorkspace(name: String!): Workspace!
      disconnectSocialAccount(accountId: String!): Boolean!
      syncAccountAnalytics(accountId: String!): Boolean!
      createPost(input: CreatePostInput!): Post!
      deletePost(id: String!): Boolean!
      deleteMediaAsset(id: String!): Boolean!
      inviteWorkspaceMember(email: String!, role: String!): WorkspaceMemberInfo!
    }

    input CreatePostInput {
      content: String!
      platformAccountIds: [String!]!
      mediaUrls: [String]
      scheduledAt: String
      status: String
      title: String
      tags: [String]
      metadataJson: String
    }

    type User {
      id: String!
      email: String!
      name: String
      avatarUrl: String
      emailVerified: Boolean!
      createdAt: String!
      accountCount: Int
      postCount: Int
      workspaceCount: Int
    }

    type AuthPayload {
      user: User!
      token: String!
      expiresAt: String!
    }

    type DashboardStats {
      totalFollowers: Int!
      totalEngagement: Float!
      totalReach: Int!
      totalImpressions: Int!
      followerGrowth: Float!
      engagementGrowth: Float!
      reachGrowth: Float!
      impressionsGrowth: Float!
      accountCount: Int!
      postCount: Int!
      scheduledCount: Int!
    }

    type TimeSeriesPoint {
      date: String!
      value: Float!
    }

    type PerformancePoint {
      date: String!
      followers: Float!
      engagement: Float!
      reach: Float!
      impressions: Float!
    }

    type AccountAnalytics {
      accountId: String!
      followers: Int!
      following: Int!
      totalPosts: Int!
      engagement: Float!
      reach: Int!
      impressions: Int!
      clicks: Int!
      shares: Int!
      followerGrowth: Float!
      engagementGrowth: Float!
      reachGrowth: Float!
      impressionsGrowth: Float!
      postCount: Int!
      timeSeries: [TimeSeriesPoint!]!
      recentPosts: [PostAnalytics!]!
    }

    type PostAnalytics {
      id: String!
      content: String!
      publishedAt: String
      likes: Int!
      comments: Int!
      shares: Int!
      reach: Int!
      impressions: Int!
    }

    type Notification {
      id: String!
      type: String!
      title: String!
      body: String
      read: Boolean!
      createdAt: String!
    }

    type AiChatPreview {
      id: String!
      title: String
      createdAt: String!
      updatedAt: String!
    }

    type AiMessage {
      id: String!
      role: String!
      content: String!
      createdAt: String!
    }

    type AiChatResponse {
      chatId: String!
      response: String!
    }

    type WorkspaceMembership {
      id: String!
      role: String!
      workspace: Workspace!
    }

    type Workspace {
      id: String!
      name: String!
      slug: String!
      memberCount: Int
    }

    type WorkspaceMemberInfo {
      id: String!
      name: String
      email: String!
      role: String!
      status: String!
    }

    type Plan {
      id: String!
      name: String!
      price: Float!
      interval: String!
      features: [String!]!
    }

    type SocialAccount {
      id: String!
      platform: String!
      username: String!
      displayName: String
      avatarUrl: String
      isActive: Boolean!
      connectedAt: String!
      tokenExpiry: String
      postCount: Int
      followers: Int
    }

    type Post {
      id: String!
      content: String!
      status: String!
      scheduledAt: String
      publishedAt: String
      createdAt: String!
      platforms: [PostPlatformEntry!]!
      mediaIds: [String!]!
    }

    type PostPlatformEntry {
      id: String!
      platform: String!
      username: String!
      status: String!
      platformPostId: String
      publishedAt: String
      error: String
    }

    type MediaAsset {
      id: String!
      fileName: String!
      mimeType: String!
      type: String!
      size: Int!
      url: String!
      thumbnailUrl: String
      width: Int
      height: Int
      duration: Float
      createdAt: String!
    }
  `,

  resolvers: {
    Query: {
      me: async (_root, _args, ctx) => {
        const { user } = requireAuth(ctx);
        const profile = await AuthService.getProfile(user.id);
        return {
          ...profile,
          createdAt: profile.createdAt.toISOString(),
          accountCount: profile._count.accounts,
          postCount: profile._count.posts,
          workspaceCount: profile._count.workspaces,
        };
      },

      dashboardStats: async (_root, _args, ctx) => {
        const { user } = requireAuth(ctx);
        return AnalyticsService.getDashboardStats(user.id);
      },

      followerTimeSeries: async (_root, args: { days?: number }, ctx) => {
        const { user } = requireAuth(ctx);
        return AnalyticsService.getFollowerTimeSeries(user.id, args.days ?? 30);
      },

      performanceTimeSeries: async (_root, args: { days?: number }, ctx) => {
        const { user } = requireAuth(ctx);
        return AnalyticsService.getPerformanceTimeSeries(user.id, args.days ?? 30);
      },

      accountAnalytics: async (_root, args: { accountId: string; days?: number }, ctx) => {
        const { user } = requireAuth(ctx);
        return AnalyticsService.getAccountAnalytics(user.id, args.accountId, args.days ?? 30);
      },

      notifications: async (_root, args: { unreadOnly?: boolean; limit?: number }, ctx) => {
        const { user } = requireAuth(ctx);
        const items = await NotificationService.getForUser(user.id, {
          unreadOnly: args.unreadOnly ?? false,
          limit: args.limit ?? 20,
        });
        return items.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() }));
      },

      unreadNotificationCount: async (_root, _args, ctx) => {
        const { user } = requireAuth(ctx);
        return NotificationService.getUnreadCount(user.id);
      },

      aiChats: async (_root, _args, ctx) => {
        const { user } = requireAuth(ctx);
        const chats = await AiService.getUserChats(user.id);
        return chats.map((c) => ({
          ...c,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
        }));
      },

      aiChatMessages: async (_root, args: { chatId: string }, ctx) => {
        const { user } = requireAuth(ctx);
        const messages = await AiService.getChatMessages(args.chatId, user.id);
        return messages.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }));
      },

      aiSuggestions: async (_root, _args, ctx) => {
        const { user } = requireAuth(ctx);
        return AiService.getSuggestions(user.id, user.name || undefined);
      },

      workspaces: async (_root, _args, ctx) => {
        const { user } = requireAuth(ctx);
        const memberships = await WorkspaceService.getUserWorkspaces(user.id);
        return memberships.map((m) => ({
          id: m.id,
          role: m.role,
          workspace: {
            id: m.workspace.id,
            name: m.workspace.name,
            slug: m.workspace.slug,
            memberCount: m.workspace._count.members,
          },
        }));
      },

      plans: () => BillingService.getPlans(),

      socialAccounts: async (_root, args: { noCache?: boolean }, ctx) => {
        const { user } = requireAuth(ctx);
        const accounts = await SocialService.getUserAccounts(user.id, args.noCache ?? false);

        // GraphQL invokes this field only when selected. Share one lazy lookup
        // across the entire list, including aliases and fragment selections.
        let followers: ReturnType<typeof AnalyticsService.getLatestFollowers> | undefined;
        return accounts.map((a) => ({
          ...a,
          connectedAt: typeof a.connectedAt === "string" ? a.connectedAt : a.connectedAt.toISOString(),
          tokenExpiry: a.tokenExpiry
            ? (typeof a.tokenExpiry === "string" ? a.tokenExpiry : a.tokenExpiry.toISOString())
            : null,
          postCount: a._count?.posts ?? 0,
          followers: async () => {
            followers ??= AnalyticsService.getLatestFollowers(user.id);
            return (await followers).get(a.id) ?? null;
          },
        }));
      },


      posts: async (_root, args: { status?: string; limit?: number; offset?: number }, ctx) => {
        const { user } = requireAuth(ctx);
        const where: Record<string, unknown> = { userId: user.id };
        if (args.status) where.status = args.status;
        const posts = await prisma.post.findMany({
          where,
          orderBy: { createdAt: "desc" },
          take: args.limit ?? 20,
          skip: args.offset ?? 0,
          include: {
            platforms: { include: { account: { select: { platform: true, username: true } } } },
          },
        });
        return posts.map((p) => ({
          ...p,
          createdAt: p.createdAt.toISOString(),
          scheduledAt: p.scheduledAt?.toISOString() ?? null,
          publishedAt: p.publishedAt?.toISOString() ?? null,
          platforms: p.platforms.map((pp) => ({
            id: pp.id,
            platform: pp.account.platform,
            username: pp.account.username,
            status: pp.status,
            platformPostId: pp.platformPostId,
            publishedAt: pp.publishedAt?.toISOString() ?? null,
            error: pp.error,
          })),
        }));
      },

      post: async (_root, args: { id: string }, ctx) => {
        const { user } = requireAuth(ctx);
        const p = await prisma.post.findFirst({
          where: { id: args.id, userId: user.id },
          include: {
            platforms: { include: { account: { select: { platform: true, username: true } } } },
          },
        });
        if (!p) return null;
        return {
          ...p,
          createdAt: p.createdAt.toISOString(),
          scheduledAt: p.scheduledAt?.toISOString() ?? null,
          publishedAt: p.publishedAt?.toISOString() ?? null,
          platforms: p.platforms.map((pp) => ({
            id: pp.id,
            platform: pp.account.platform,
            username: pp.account.username,
            status: pp.status,
            platformPostId: pp.platformPostId,
            publishedAt: pp.publishedAt?.toISOString() ?? null,
            error: pp.error,
          })),
        };
      },

      mediaAssets: async (_root, args: { limit?: number; offset?: number }, ctx) => {
        const { user } = requireAuth(ctx);
        const assets = await MediaService.getUserAssets(user.id, {
          limit: args.limit ?? 30,
          offset: args.offset ?? 0,
        });
        return assets.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() }));
      },

      scheduledPosts: async (_root, args: { limit?: number }, ctx) => {
        const { user } = requireAuth(ctx);
        const posts = await prisma.post.findMany({
          where: { userId: user.id, status: "SCHEDULED" },
          orderBy: { scheduledAt: "asc" },
          take: args.limit ?? 50,
          include: {
            platforms: { include: { account: { select: { platform: true, username: true } } } },
          },
        });
        return posts.map((p) => ({
          ...p,
          createdAt: p.createdAt.toISOString(),
          scheduledAt: p.scheduledAt?.toISOString() ?? null,
          publishedAt: p.publishedAt?.toISOString() ?? null,
          platforms: p.platforms.map((pp) => ({
            id: pp.id,
            platform: pp.account.platform,
            username: pp.account.username,
            status: pp.status,
            platformPostId: pp.platformPostId,
            publishedAt: pp.publishedAt?.toISOString() ?? null,
            error: pp.error,
          })),
        }));
      },

      workspaceMembers: async (_root, _args, ctx) => {
        const { user } = requireAuth(ctx);
        const workspaceId = await WorkspaceService.getOrCreateDefaultWorkspace(user.id);
        const members = await prisma.workspaceMember.findMany({
          where: { workspaceId },
          include: { user: true },
        });
        return members.map(m => ({
          id: m.id,
          name: m.user.name,
          email: m.user.email,
          role: m.role,
          status: m.user.passwordHash ? "ACTIVE" : "INVITED",
        }));
      },
    },

    Mutation: {
      register: async (_root, args: { email: string; password: string; name: string }) => {
        const result = await AuthService.register(args);
        return {
          user: { ...result.user, createdAt: result.user.createdAt.toISOString() },
          token: result.session.token,
          expiresAt: result.session.expiresAt.toISOString(),
        };
      },

      login: async (_root, args: { email: string; password: string }) => {
        const result = await AuthService.login(args);
        return {
          user: { ...result.user, createdAt: result.user.createdAt.toISOString() },
          token: result.session.token,
          expiresAt: result.session.expiresAt.toISOString(),
        };
      },

      logout: async (_root, _args, ctx) => {
        const { user, sessionId } = requireAuth(ctx);
        await AuthService.logout(sessionId, user.id);
        return true;
      },

      updateProfile: async (_root, args: { name?: string; avatarUrl?: string }, ctx) => {
        const { user } = requireAuth(ctx);
        const updated = await AuthService.updateProfile(user.id, args);
        return { ...updated, createdAt: updated.createdAt.toISOString() };
      },

      updatePassword: async (_root, args: { currentPassword: string; newPassword: string }, ctx) => {
        const { user } = requireAuth(ctx);
        return AuthService.updatePassword(user.id, args);
      },

      markNotificationRead: async (_root, args: { id: string }, ctx) => {
        const { user } = requireAuth(ctx);
        await NotificationService.markRead(user.id, args.id);
        return true;
      },

      markAllNotificationsRead: async (_root, _args, ctx) => {
        const { user } = requireAuth(ctx);
        await NotificationService.markAllRead(user.id);
        return true;
      },

      aiChat: async (_root, args: { message: string; chatId?: string }, ctx) => {
        const { user } = requireAuth(ctx);
        const workspaceId = await WorkspaceService.getOrCreateDefaultWorkspace(user.id);
        const isWithinLimit = await BillingService.checkLimit(workspaceId, "aiCredits");
        if (!isWithinLimit) {
          throw new LimitExceededError("You have reached your daily AI credit limit allowed by your plan.");
        }
        return AiService.chat({ userId: user.id, userName: user.name || undefined, message: args.message, chatId: args.chatId });
      },

      aiGenerateContent: async (_root, args: { prompt: string; platform?: string; tone?: string }, ctx) => {
        const { user } = requireAuth(ctx);
        const workspaceId = await WorkspaceService.getOrCreateDefaultWorkspace(user.id);
        const isWithinLimit = await BillingService.checkLimit(workspaceId, "aiCredits");
        if (!isWithinLimit) {
          throw new LimitExceededError("You have reached your daily AI credit limit allowed by your plan.");
        }
        return AiService.generateContent(args);
      },

      aiSuggestHashtags: async (_root, args: { content: string; platform?: string }, ctx) => {
        const { user } = requireAuth(ctx);
        const workspaceId = await WorkspaceService.getOrCreateDefaultWorkspace(user.id);
        const isWithinLimit = await BillingService.checkLimit(workspaceId, "aiCredits");
        if (!isWithinLimit) {
          throw new LimitExceededError("You have reached your daily AI credit limit allowed by your plan.");
        }
        return AiService.suggestHashtags(args.content, args.platform ?? undefined);
      },

      createWorkspace: async (_root, args: { name: string }, ctx) => {
        const { user } = requireAuth(ctx);
        const ws = await WorkspaceService.create(user.id, args.name);
        return {
          id: ws.id,
          name: ws.name,
          slug: ws.slug,
          memberCount: ws._count.members,
        };
      },

      disconnectSocialAccount: async (_root, args: { accountId: string }, ctx) => {
        const { user } = requireAuth(ctx);
        await SocialService.disconnectAccount(user.id, args.accountId);
        return true;
      },

      syncAccountAnalytics: async (_root, args: { accountId: string }, ctx) => {
        const { user } = requireAuth(ctx);

        // Verify ownership
        const account = await prisma.socialAccount.findFirst({
          where: { id: args.accountId, userId: user.id, isActive: true },
          select: { platform: true },
        });
        if (!account) throw new Error("Account not found");

        // Sync directly inline — doesn't require the worker/Redis to be running
        try {
          const accessToken = await SocialService.getAccessToken(args.accountId);
          const provider = getProvider(account.platform);
          const isMock = accessToken === "mock_access_token";
          const analytics = isMock
            ? { followers: 1250, following: 340, totalPosts: 45, engagement: 5.6, reach: 8900, impressions: 12000 }
            : await provider.getAnalytics(accessToken);
          await AnalyticsService.saveSnapshot(args.accountId, analytics);
        } catch (err) {
          console.error(`[syncAccountAnalytics] Direct sync failed for ${args.accountId}:`, err);
          // Best-effort queue job as fallback
          enqueueAnalytics({ accountId: args.accountId, type: "full_sync" }).catch(() => {});
          throw new Error("Analytics sync failed. Please try again.");
        }

        return true;
      },


      createPost: async (
        _root,
        args: { input: { content: string; platformAccountIds: string[]; mediaUrls?: string[]; scheduledAt?: string; status?: string; title?: string; tags?: string[]; metadataJson?: string } },
        ctx
      ) => {
        const { user } = requireAuth(ctx);
        const { input } = args;

        if (input.status && !ALLOWED_CREATE_POST_STATUSES.has(input.status)) {
          throw new ValidationError(`Invalid post status: ${input.status}`);
        }

        let scheduledDate: Date | null = null;
        if (input.scheduledAt) {
          scheduledDate = new Date(input.scheduledAt);
          if (Number.isNaN(scheduledDate.getTime())) {
            throw new ValidationError("Invalid scheduledAt timestamp");
          }
        }

        let parsedMetadata: Record<string, unknown> | null = null;
        if (input.metadataJson) {
          try {
            parsedMetadata = JSON.parse(input.metadataJson);
          } catch {
            throw new ValidationError("metadataJson must be valid JSON");
          }
        }

        const initialStatus: PostStatus =
          input.status === "DRAFT"
            ? "DRAFT"
            : scheduledDate
              ? "SCHEDULED"
              : input.status === "PUBLISHED" || input.status === "QUEUED"
                ? "QUEUED"
                : "DRAFT";

        const uniqueAccountIds = Array.from(new Set(input.platformAccountIds));
        if ((initialStatus === "QUEUED" || initialStatus === "SCHEDULED") && uniqueAccountIds.length === 0) {
          throw new ValidationError("Select at least one connected social account to publish or schedule");
        }

        const workspaceId = await WorkspaceService.getOrCreateDefaultWorkspace(user.id);
        const [isWithinLimit, ownedAccounts] = await Promise.all([
          BillingService.checkLimit(workspaceId, "posts"),
          uniqueAccountIds.length > 0
            ? prisma.socialAccount.findMany({
                where: { id: { in: uniqueAccountIds }, userId: user.id, isActive: true },
                select: { id: true },
              })
            : Promise.resolve([]),
        ]);

        if (!isWithinLimit) {
          throw new LimitExceededError("You have reached the monthly post limit allowed by your plan.");
        }
        if (ownedAccounts.length !== uniqueAccountIds.length) {
          throw new AuthorizationError("One or more selected social accounts are invalid or inactive");
        }

        const post = await prisma.post.create({
          data: {
            userId: user.id,
            workspaceId,
            content: input.content,
            title: input.title || null,
            metadata: parsedMetadata as any,
            status: initialStatus,
            scheduledAt: initialStatus === "SCHEDULED" ? scheduledDate : null,
            mediaIds: input.mediaUrls ?? [],
            platforms: {
              create: uniqueAccountIds.map((accountId) => ({
                accountId,
                status: initialStatus,
              })),
            },
            tags:
              input.tags && input.tags.length > 0
                ? {
                    connectOrCreate: input.tags.map((tag) => ({
                      where: { name: tag },
                      create: { name: tag },
                    })),
                  }
                : undefined,
          },
          include: {
            platforms: { include: { account: { select: { platform: true, username: true } } } },
          },
        });

        // Enqueue publish jobs in a single batch (immediate or delayed for scheduled posts)
        const shouldEnqueue = initialStatus === "QUEUED" || (initialStatus === "SCHEDULED" && Boolean(post.scheduledAt));
        if (shouldEnqueue && post.platforms.length > 0) {
          const delay =
            initialStatus === "SCHEDULED" && post.scheduledAt
              ? Math.max(0, post.scheduledAt.getTime() - Date.now())
              : undefined;
          try {
            await enqueuePublishBatch(
              post.platforms.map((pp) => ({
                postId: post.id,
                postPlatformId: pp.id,
                accountId: pp.accountId,
                content: post.content,
                mediaUrls: post.mediaIds,
              })),
              delay
            );
          } catch (enqueueErr) {
            await prisma.$transaction([
              prisma.post.update({ where: { id: post.id }, data: { status: "FAILED" } }),
              prisma.postPlatform.updateMany({
                where: { postId: post.id },
                data: { status: "FAILED", error: "Failed to enqueue publish job" },
              }),
            ]).catch(() => {});
            await AnalyticsService.invalidatePosts(user.id, uniqueAccountIds);
            throw enqueueErr;
          }
        }

        await AnalyticsService.invalidatePosts(user.id, uniqueAccountIds);
        return {
          ...post,
          createdAt: post.createdAt.toISOString(),
          scheduledAt: post.scheduledAt?.toISOString() ?? null,
          publishedAt: post.publishedAt?.toISOString() ?? null,
          platforms: post.platforms.map((pp) => ({
            id: pp.id,
            platform: pp.account.platform,
            username: pp.account.username,
            status: pp.status,
            platformPostId: pp.platformPostId,
            publishedAt: pp.publishedAt?.toISOString() ?? null,
            error: pp.error,
          })),
        };
      },

      deletePost: async (_root, args: { id: string }, ctx) => {
        const { user } = requireAuth(ctx);
        const post = await prisma.post.findFirst({
          where: { id: args.id, userId: user.id },
          select: { platforms: { select: { accountId: true } } },
        });
        if (!post) throw new NotFoundError("Post", args.id);
        await prisma.post.delete({ where: { id: args.id }, select: { id: true } });
        await AnalyticsService.invalidatePosts(user.id, post.platforms.map((p) => p.accountId));
        return true;
      },

      deleteMediaAsset: async (_root, args: { id: string }, ctx) => {
        const { user } = requireAuth(ctx);
        await MediaService.delete(user.id, args.id);
        return true;
      },

      deleteAiChat: async (_root, args: { chatId: string }, ctx) => {
        const { user } = requireAuth(ctx);
        const chat = await prisma.aiChat.findUnique({
          where: { id: args.chatId },
          select: { userId: true },
        });
        if (!chat || chat.userId !== user.id) {
          throw new AuthorizationError("Not authorized to delete this chat");
        }
        await prisma.aiChat.delete({ where: { id: args.chatId } });
        return true;
      },

      inviteWorkspaceMember: async (_root, args: { email: string; role: string }, ctx) => {
        const { user } = requireAuth(ctx);
        const email = validateEmail(args.email);
        const role = args.role as Role;
        if (!ALLOWED_INVITE_ROLES.has(role)) {
          throw new ValidationError(`Invalid workspace role: ${args.role}`);
        }

        const workspaceId = await WorkspaceService.getOrCreateDefaultWorkspace(user.id);
        await WorkspaceService.assertCanManageMembers(workspaceId, user.id, role);

        const [existingUser, workspace] = await Promise.all([
          prisma.user.findUnique({ where: { email } }),
          prisma.workspace.findUnique({ where: { id: workspaceId }, select: { name: true } }),
        ]);

        const targetUser =
          existingUser ??
          (await prisma.user.create({
            data: {
              email,
              name: email.split("@")[0] || "Invited Member",
              emailVerified: false,
            },
          }));

        const member = await WorkspaceService.addMember(workspaceId, user.id, targetUser.id, role);

        EmailService.sendWorkspaceInvite(email, workspace?.name || "Workspace", role).catch((err) => {
          console.error("Failed to send workspace invite email", err);
        });

        return {
          id: member.id,
          name: targetUser.name,
          email: targetUser.email,
          role: member.role,
          status: targetUser.passwordHash ? "ACTIVE" : "INVITED",
        };
      },
    },
  },
});
