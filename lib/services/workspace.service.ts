// ─── Workspace Service ──────────────────────────────────
// Manages workspaces, team members, and role-based access

import { prisma } from "@/lib/prisma";
import { validateString, generateSlug } from "@/lib/utils/validators";
import { AuthorizationError, ConflictError } from "@/lib/utils/errors";
import type { Role } from "@/generated/prisma/client";

export class WorkspaceService {
  static async create(userId: string, name: string) {
    const validName = validateString(name, "name", { min: 2, max: 50 });
    const baseSlug = generateSlug(validName) || `workspace-${Date.now().toString(36)}`;
    let slug = baseSlug;

    const existingSlugs = await prisma.workspace.findMany({
      where: { slug: { startsWith: baseSlug.slice(0, 40) } },
      select: { slug: true },
    });
    if (existingSlugs.length > 0) {
      const taken = new Set(existingSlugs.map((w) => w.slug));
      let suffix = 1;
      while (taken.has(slug)) {
        const suffixStr = `-${suffix}`;
        slug = baseSlug.slice(0, 48 - suffixStr.length) + suffixStr;
        suffix++;
      }
    }

    return prisma.$transaction(async (tx) => {
      const workspace = await tx.workspace.create({
        data: { name: validName, slug },
        include: { _count: { select: { members: true } } },
      });
      await tx.workspaceMember.create({
        data: { workspaceId: workspace.id, userId, role: "OWNER" },
      });
      return workspace;
    });
  }

  static async getOrCreateDefaultWorkspace(userId: string): Promise<string> {
    const member = await prisma.workspaceMember.findFirst({
      where: { userId },
      orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
      select: { workspaceId: true },
    });
    if (member) return member.workspaceId;

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    const workspaceName = `${user?.name || "Personal"}'s Workspace`;
    const ws = await this.create(userId, workspaceName);
    return ws.id;
  }

  static async getUserWorkspaces(userId: string) {
    return prisma.workspaceMember.findMany({
      where: { userId },
      orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
      include: {
        workspace: {
          include: { _count: { select: { members: true } } },
        },
      },
    });
  }

  static async addMember(workspaceId: string, inviterId: string, userId: string, role: Role = "MEMBER") {
    const inviter = await this._requireRole(workspaceId, inviterId, ["OWNER", "ADMIN"]);
    if (role === "OWNER" && inviter.role !== "OWNER") {
      throw new AuthorizationError("Only workspace owners can assign the OWNER role");
    }

    const existing = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (existing) throw new ConflictError("User is already a member");

    return prisma.workspaceMember.create({
      data: { workspaceId, userId, role },
    });
  }

  static async assertCanManageMembers(workspaceId: string, userId: string, targetRole?: Role) {
    const actor = await this._requireRole(workspaceId, userId, ["OWNER", "ADMIN"]);
    if (targetRole === "OWNER" && actor.role !== "OWNER") {
      throw new AuthorizationError("Only workspace owners can assign the OWNER role");
    }
  }

  static async removeMember(workspaceId: string, removerId: string, userId: string) {
    await this._requireRole(workspaceId, removerId, ["OWNER", "ADMIN"]);
    await prisma.workspaceMember.deleteMany({ where: { workspaceId, userId } });
  }

  static async updateMemberRole(workspaceId: string, updaterId: string, userId: string, role: Role) {
    await this._requireRole(workspaceId, updaterId, ["OWNER"]);
    return prisma.workspaceMember.update({
      where: { workspaceId_userId: { workspaceId, userId } },
      data: { role },
    });
  }

  private static async _requireRole(workspaceId: string, userId: string, roles: Role[]) {
    const member = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!member || !roles.includes(member.role)) {
      throw new AuthorizationError("Insufficient workspace permissions");
    }
    return member;
  }
}
