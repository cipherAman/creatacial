// ─── Social Account Service ─────────────────────────────
// Manages connected social platform accounts — connect, disconnect,
// token refresh, and account health monitoring.
// Does NOT contain platform-specific API logic (that's in providers/).

import { prisma } from "@/lib/prisma";
import { cacheGet, cacheSet, cacheDel } from "@/lib/redis";
import { encrypt, decrypt } from "@/lib/utils/crypto";
import { NotFoundError, ConflictError, PlatformError, LimitExceededError } from "@/lib/utils/errors";
import { AnalyticsService } from "./analytics.service";
import { AuditService } from "./audit.service";
import { WorkspaceService } from "./workspace.service";
import { BillingService } from "./billing.service";
import { getProvider } from "@/lib/providers/index";
import type { Platform } from "@/generated/prisma/client";

// ─── Types ──────────────────────────────────────────────

export interface ConnectAccountInput {
  platform: Platform;
  platformId: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  accessToken: string;
  refreshToken?: string;
  tokenExpiry?: Date;
  scopes?: string[];
  metadata?: Record<string, unknown>;
}

// ─── Refresh Deduplication ──────────────────────────────
const refreshInFlight = new Map<string, Promise<string>>();

// ─── Service ────────────────────────────────────────────

export class SocialService {
  /**
   * Connect a social account to the user.
   */
  static async connectAccount(
    userId: string,
    input: ConnectAccountInput
  ) {
    // Check for duplicates
    const existing = await prisma.socialAccount.findUnique({
      where: {
        platform_platformId: {
          platform: input.platform,
          platformId: input.platformId,
        },
      },
    });

    if (existing && existing.userId !== userId) {
      throw new ConflictError(
        "This account is already connected to another user"
      );
    }

    // Check plan limits
    const isNewConnection = !existing || !existing.isActive;
    if (isNewConnection) {
      const workspaceId = await WorkspaceService.getOrCreateDefaultWorkspace(userId);
      const isWithinLimit = await BillingService.checkLimit(workspaceId, "accounts");
      if (!isWithinLimit) {
        throw new LimitExceededError(
          "You have reached the maximum number of social accounts allowed by your plan."
        );
      }
    }

    // Encrypt tokens before storage
    const encryptedAccess = await encrypt(input.accessToken);
    const encryptedRefresh = input.refreshToken
      ? await encrypt(input.refreshToken)
      : null;

    const account = await prisma.socialAccount.upsert({
      where: {
        platform_platformId: {
          platform: input.platform,
          platformId: input.platformId,
        },
      },
      create: {
        userId,
        platform: input.platform,
        platformId: input.platformId,
        username: input.username,
        displayName: input.displayName,
        avatarUrl: input.avatarUrl,
        accessToken: encryptedAccess,
        refreshToken: encryptedRefresh,
        tokenExpiry: input.tokenExpiry,
        scopes: input.scopes ?? [],
        metadata: (input.metadata ?? {}) as any,
      },
      update: {
        accessToken: encryptedAccess,
        refreshToken: encryptedRefresh,
        tokenExpiry: input.tokenExpiry,
        username: input.username,
        displayName: input.displayName,
        avatarUrl: input.avatarUrl,
        isActive: true,
        metadata: (input.metadata ?? {}) as any,
      },
    });

    // Invalidate cache
    await AnalyticsService.invalidateAccount(userId, account.id);

    AuditService.log({
      userId,
      action: "CONNECT",
      entity: "social_account",
      entityId: account.id,
      changes: { platform: input.platform, username: input.username },
    }).catch(console.error);

    return account;
  }

  /**
   * Disconnect (deactivate) a social account.
   */
  static async disconnectAccount(userId: string, accountId: string) {
    const account = await prisma.socialAccount.findFirst({
      where: { id: accountId, userId },
      select: { id: true, platform: true },
    });

    if (!account) throw new NotFoundError("Social Account", accountId);

    await prisma.socialAccount.update({
      where: { id: accountId },
      data: { isActive: false },
      select: { id: true },
    });

    await AnalyticsService.invalidateAccount(userId, account.id);

    AuditService.log({
      userId,
      action: "DISCONNECT",
      entity: "social_account",
      entityId: accountId,
      changes: { platform: account.platform },
    }).catch(console.error);
  }

  /**
   * Get all connected accounts for a user (cached).
   */
  static async getUserAccounts(userId: string, noCache = false) {
    const cacheKey = `accounts:${userId}`;
    if (!noCache) {
      const cached = await cacheGet<Awaited<ReturnType<typeof this._fetchAccounts>>>(cacheKey);
      if (cached) return cached;
    } else {
      // Invalidate so next call also gets fresh data
      await cacheDel(cacheKey);
    }

    const accounts = await this._fetchAccounts(userId);
    await cacheSet(cacheKey, accounts, 300); // 5 min cache
    return accounts;
  }

  private static async _fetchAccounts(userId: string) {
    return prisma.socialAccount.findMany({
      where: { userId, isActive: true },
      select: {
        id: true,
        platform: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        isActive: true,
        connectedAt: true,
        tokenExpiry: true,
        _count: { select: { posts: true } },
      },
      orderBy: { connectedAt: "desc" },
    });
  }

  /**
   * Get decrypted access token for a social account.
   * Used internally by providers when making API calls.
   */
  static async getAccessToken(accountId: string): Promise<string> {
    const account = await prisma.socialAccount.findUnique({
      where: { id: accountId },
      select: { accessToken: true, refreshToken: true, tokenExpiry: true, platform: true, isActive: true },
    });

    if (!account) throw new NotFoundError("Social Account", accountId);
    if (!account.isActive) {
      throw new PlatformError(account.platform, "Account is disconnected");
    }

    const decryptedAccess = await decrypt(account.accessToken);
    if (decryptedAccess === "mock_access_token") {
      return decryptedAccess;
    }

    // Check if token needs refresh (with in-flight deduplication per account)
    if (account.tokenExpiry && account.tokenExpiry < new Date()) {
      if (account.refreshToken) {
        let pending = refreshInFlight.get(accountId);
        if (!pending) {
          pending = this._refreshAccessToken(accountId, account.platform, account.refreshToken).finally(
            () => {
              refreshInFlight.delete(accountId);
            }
          );
          refreshInFlight.set(accountId, pending);
        }
        return pending;
      }
      throw new PlatformError(account.platform, "Access token expired and no refresh token available");
    }

    return decryptedAccess;
  }

  /**
   * Refresh an expired access token using the refresh token.
   */
  private static async _refreshAccessToken(
    accountId: string,
    platform: Platform,
    encryptedRefreshToken: string
  ): Promise<string> {
    const refreshToken = await decrypt(encryptedRefreshToken);
    const provider = getProvider(platform);
    const newTokens = await provider.refreshToken(refreshToken);

    const encryptedAccess = await encrypt(newTokens.accessToken);
    const encryptedRefresh = newTokens.refreshToken
      ? await encrypt(newTokens.refreshToken)
      : undefined;

    await prisma.socialAccount.update({
      where: { id: accountId },
      data: {
        accessToken: encryptedAccess,
        ...(encryptedRefresh ? { refreshToken: encryptedRefresh } : {}),
        tokenExpiry: newTokens.expiresAt,
      },
    });

    return newTokens.accessToken;
  }

  /**
   * Check connection health for all user accounts.
   */
  static async checkAccountHealth(userId: string) {
    const accounts = await prisma.socialAccount.findMany({
      where: { userId, isActive: true },
      select: { id: true, platform: true, tokenExpiry: true },
    });

    return accounts.map((account) => ({
      id: account.id,
      platform: account.platform,
      healthy: !account.tokenExpiry || account.tokenExpiry > new Date(),
      expiresAt: account.tokenExpiry,
    }));
  }
}
