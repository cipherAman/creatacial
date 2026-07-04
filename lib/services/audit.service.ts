// ─── Audit Log Service ──────────────────────────────────
// Records all significant user actions for security and compliance

import { prisma } from "@/lib/prisma";
import type { AuditAction } from "@/generated/prisma/client";

interface AuditLogInput {
  userId?: string;
  action: AuditAction;
  entity: string;
  entityId: string;
  changes?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export class AuditService {
  /**
   * Record an audit log entry. Fire-and-forget — never throws.
   */
  static async log(input: AuditLogInput): Promise<void> {
    try {
      await prisma.auditLog.create({
        data: {
          userId: input.userId,
          action: input.action,
          entity: input.entity,
          entityId: input.entityId,
          changes: (input.changes as any) ?? undefined,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
        },
      });
    } catch (error) {
      // Audit logging should never break the main flow
      console.error("[AuditService] Failed to write log:", error);
    }
  }

  /**
   * Query audit logs for a user.
   */
  static async getForUser(
    userId: string,
    options: { limit?: number; offset?: number; entity?: string } = {}
  ) {
    const { limit = 50, offset = 0, entity } = options;

    return prisma.auditLog.findMany({
      where: {
        userId,
        ...(entity ? { entity } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    });
  }

  /**
   * Query audit logs for a specific entity.
   */
  static async getForEntity(entity: string, entityId: string) {
    return prisma.auditLog.findMany({
      where: { entity, entityId },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });
  }
}
