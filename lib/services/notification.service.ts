// ─── Notification Service ───────────────────────────────
// Handles in-app, email, and push notifications

import { prisma } from "@/lib/prisma";
import type { NotificationType } from "@/generated/prisma/client";

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  data?: Record<string, unknown>;
}

export class NotificationService {
  static async create(input: CreateNotificationInput) {
    return prisma.notification.create({ data: input as any });
  }

  static async createBulk(inputs: CreateNotificationInput[]) {
    return prisma.notification.createMany({ data: inputs as any });
  }

  static async getForUser(userId: string, opts: { unreadOnly?: boolean; limit?: number; offset?: number } = {}) {
    const { unreadOnly = false, limit = 20, offset = 0 } = opts;
    return prisma.notification.findMany({
      where: { userId, ...(unreadOnly ? { read: false } : {}) },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    });
  }

  static async getUnreadCount(userId: string): Promise<number> {
    return prisma.notification.count({ where: { userId, read: false } });
  }

  static async markRead(userId: string, notificationId: string) {
    return prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { read: true },
    });
  }

  static async markAllRead(userId: string) {
    return prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
  }
}
