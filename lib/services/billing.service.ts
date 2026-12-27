// ─── Billing Service ────────────────────────────────────
// Stub for SaaS subscription management (Stripe integration ready)

import { prisma } from "@/lib/prisma";

export interface Plan {
  id: string;
  name: string;
  price: number;
  interval: "month" | "year";
  features: string[];
  limits: { accounts: number; posts: number; aiCredits: number };
}

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    interval: "month",
    features: ["2 social accounts", "30 posts/month", "Basic analytics", "5 AI credits/day"],
    limits: { accounts: 2, posts: 30, aiCredits: 5 },
  },
  {
    id: "pro",
    name: "Pro",
    price: 29,
    interval: "month",
    features: ["10 social accounts", "Unlimited posts", "Advanced analytics", "100 AI credits/day", "Team collaboration", "Priority support"],
    limits: { accounts: 10, posts: -1, aiCredits: 100 },
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 99,
    interval: "month",
    features: ["Unlimited accounts", "Unlimited posts", "Custom analytics", "Unlimited AI", "White-label", "Dedicated support", "API access"],
    limits: { accounts: -1, posts: -1, aiCredits: -1 },
  },
];

export class BillingService {
  static getPlans(): Plan[] {
    return PLANS;
  }

  static async getCurrentPlan(_workspaceId: string): Promise<Plan> {
    return PLANS.find((p) => p.id === "enterprise")!;
  }

  static async checkLimit(workspaceId: string, resource: keyof Plan["limits"]): Promise<boolean> {
    const plan = await this.getCurrentPlan(workspaceId);
    const limit = plan.limits[resource];
    if (limit === -1) return true; // unlimited

    if (resource === "accounts") {
      const members = await prisma.workspaceMember.findMany({
        where: { workspaceId },
        select: { userId: true },
      });
      const userIds = members.map((m) => m.userId);
      const count = await prisma.socialAccount.count({
        where: { userId: { in: userIds }, isActive: true },
      });
      return count < limit;
    }

    if (resource === "posts") {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const count = await prisma.post.count({
        where: {
          workspaceId,
          createdAt: { gte: startOfMonth },
        },
      });
      return count < limit;
    }

    if (resource === "aiCredits") {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      const members = await prisma.workspaceMember.findMany({
        where: { workspaceId },
        select: { userId: true },
      });
      const userIds = members.map((m) => m.userId);

      const count = await prisma.aiMessage.count({
        where: {
          chat: { userId: { in: userIds } },
          role: "user",
          createdAt: { gte: startOfToday },
        },
      });
      return count < limit;
    }

    return true;
  }

  // TODO: Stripe integration
  // static async createCheckoutSession(workspaceId: string, planId: string) {}
  // static async handleWebhook(event: Stripe.Event) {}
  // static async cancelSubscription(workspaceId: string) {}
}
