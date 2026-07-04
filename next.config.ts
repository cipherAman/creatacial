import { withSentryConfig } from "@sentry/nextjs";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["10.27.95.16", "localhost:3000"],
};

export default withSentryConfig(nextConfig, {
  silent: true,
  org: "creatacial",
  project: "creatacial-nextjs",
});
