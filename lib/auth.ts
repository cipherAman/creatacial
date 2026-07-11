import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.NEXT_PUBLIC_APP_URL && !process.env.NEXT_PUBLIC_APP_URL.includes("localhost")
    ? process.env.NEXT_PUBLIC_APP_URL
    : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000",
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "google-placeholder-id",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "google-placeholder-secret",
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID || "github-placeholder-id",
      clientSecret: process.env.GITHUB_CLIENT_SECRET || "github-placeholder-secret",
    },
  },
  user: {
    fields: {
      image: "avatarUrl",
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
  },
  advanced: {
    trustedProxyHeaders: true,
  },
});
