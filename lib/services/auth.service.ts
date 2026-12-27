// ─── Auth Service ───────────────────────────────────────
// Handles registration, login, session management, and password operations.
// All business logic lives here — GraphQL resolvers simply delegate.

import { prisma } from "@/lib/prisma";
import { AUTH } from "@/lib/constants";
import {
  hashPassword,
  verifyPassword,
  generateToken,
} from "@/lib/utils/crypto";
import {
  validateEmail,
  validatePassword,
  validateString,
} from "@/lib/utils/validators";
import {
  AuthenticationError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { AuditService } from "@/lib/services/audit.service";
import { invalidateSessionCache } from "@/lib/middleware/auth-guard";

// ─── Types ──────────────────────────────────────────────

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  user: {
    id: string;
    email: string;
    name: string | null;
    avatarUrl: string | null;
    emailVerified: boolean;
    createdAt: Date;
  };
  session: {
    token: string;
    expiresAt: Date;
  };
}

// ─── Service ────────────────────────────────────────────

export class AuthService {
  /**
   * Register a new user account.
   */
  static async register(
    input: RegisterInput,
    meta?: { ip?: string; userAgent?: string }
  ): Promise<AuthResult> {
    const email = validateEmail(input.email);
    const password = validatePassword(input.password);
    const name = validateString(input.name, "name", { min: 2, max: 100 });

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictError("An account with this email already exists");
    }

    const passwordHash = await hashPassword(password);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email, name, passwordHash },
        select: {
          id: true,
          email: true,
          name: true,
          avatarUrl: true,
          emailVerified: true,
          createdAt: true,
        },
      });

      const token = generateToken();
      const expiresAt = new Date(
        Date.now() + AUTH.SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000
      );

      const session = await tx.session.create({
        data: {
          userId: user.id,
          token,
          expiresAt,
          ipAddress: meta?.ip,
          userAgent: meta?.userAgent,
        },
      });

      return { user, session: { token: session.token, expiresAt } };
    });

    AuditService.log({
      userId: result.user.id,
      action: "CREATE",
      entity: "user",
      entityId: result.user.id,
      ipAddress: meta?.ip,
      userAgent: meta?.userAgent,
    }).catch(console.error);

    return result;
  }

  /**
   * Authenticate with email + password.
   */
  static async login(
    input: LoginInput,
    meta?: { ip?: string; userAgent?: string }
  ): Promise<AuthResult> {
    const email = validateEmail(input.email);

    if (!input.password) {
      throw new ValidationError("Password is required");
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        emailVerified: true,
        createdAt: true,
        passwordHash: true,
      },
    });

    if (!user || !user.passwordHash) {
      throw new AuthenticationError("Invalid email or password");
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new AuthenticationError("Invalid email or password");
    }

    const now = new Date();
    // Prune expired sessions and enforce active session cap
    await prisma.session.deleteMany({
      where: { userId: user.id, expiresAt: { lt: now } },
    });

    const activeCount = await prisma.session.count({
      where: { userId: user.id, expiresAt: { gte: now } },
    });
    if (activeCount >= AUTH.MAX_SESSIONS_PER_USER) {
      const oldest = await prisma.session.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      if (oldest) {
        await prisma.session.deleteMany({ where: { id: oldest.id } });
        invalidateSessionCache({ sessionId: oldest.id });
      }
    }

    const token = generateToken();
    const expiresAt = new Date(
      Date.now() + AUTH.SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000
    );

    await prisma.session.create({
      data: {
        userId: user.id,
        token,
        expiresAt,
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
      },
    });

    AuditService.log({
      userId: user.id,
      action: "LOGIN",
      entity: "session",
      entityId: user.id,
      ipAddress: meta?.ip,
      userAgent: meta?.userAgent,
    }).catch(console.error);

    const { passwordHash: _, ...safeUser } = user;
    return { user: safeUser, session: { token, expiresAt } };
  }

  /**
   * Destroy a session (logout).
   */
  static async logout(sessionId: string, userId: string): Promise<void> {
    await prisma.session.deleteMany({
      where: { id: sessionId, userId },
    });
    invalidateSessionCache({ sessionId });

    AuditService.log({
      userId,
      action: "LOGOUT",
      entity: "session",
      entityId: sessionId,
    }).catch(console.error);
  }

  /**
   * Destroy all sessions for a user (logout everywhere).
   */
  static async logoutAll(userId: string): Promise<void> {
    await prisma.session.deleteMany({ where: { userId } });
    invalidateSessionCache({ userId });
  }

  /**
   * Get current user profile.
   */
  static async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        emailVerified: true,
        createdAt: true,
        _count: {
          select: {
            accounts: true,
            posts: true,
            workspaces: true,
          },
        },
      },
    });

    if (!user) throw new NotFoundError("User", userId);
    return user;
  }

  /**
   * Update user profile.
   */
  static async updateProfile(
    userId: string,
    data: { name?: string; avatarUrl?: string }
  ) {
    return prisma.user.update({
      where: { id: userId },
      data,
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        emailVerified: true,
        createdAt: true,
      },
    });
  }

  /**
   * Update user password.
   */
  static async updatePassword(
    userId: string,
    input: { currentPassword: string; newPassword: string }
  ): Promise<boolean> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });

    if (!user || !user.passwordHash) {
      throw new AuthenticationError("User not found or has no password set");
    }

    const valid = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new AuthenticationError("Current password is incorrect");
    }

    const newPassword = validatePassword(input.newPassword);
    const newHash = await hashPassword(newPassword);

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });
    invalidateSessionCache({ userId });

    AuditService.log({
      userId,
      action: "UPDATE",
      entity: "user",
      entityId: userId,
    }).catch(console.error);

    return true;
  }
}
