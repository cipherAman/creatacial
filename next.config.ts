import { withSentryConfig } from "@sentry/nextjs";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.27.95.16", "localhost:3000"],

  // Prevent pino from being bundled — it uses worker_threads which break in Edge/serverless
  serverExternalPackages: ["pino", "pino-pretty"],

  // Image optimization for external providers
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "*.googleusercontent.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
  },

  // Tree-shake large dependency barrel files for faster builds
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "date-fns"],
  },
};

export default withSentryConfig(nextConfig, {
  silent: true,
  org: "creatacial",
  project: "creatacial-nextjs",
});
