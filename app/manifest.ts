// ─── Web App Manifest ───────────────────────────────────
// PWA metadata and app install configuration

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Creatacial — AI-Powered Social Media Management",
    short_name: "Creatacial",
    description:
      "Plan, publish, and measure across every social channel — from one place. Built for creators and small teams.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#7c3aed",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
