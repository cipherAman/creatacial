// ─── Dynamic Sitemap ────────────────────────────────────
// Generates a sitemap.xml for search engine crawlers
// Includes hreflang alternates for US and Indian locales

import type { MetadataRoute } from "next";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://creatacial.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  // Helper to add locale alternates for each route
  const withLocales = (path: string) => ({
    languages: {
      "en-US": `${BASE_URL}${path}`,
      "en-IN": `${BASE_URL}${path}`,
      "x-default": `${BASE_URL}${path}`,
    },
  });

  // Public / marketing pages
  const publicRoutes: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
      alternates: withLocales(""),
    },
    {
      url: `${BASE_URL}/login`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
      alternates: withLocales("/login"),
    },
    {
      url: `${BASE_URL}/register`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
      alternates: withLocales("/register"),
    },
    {
      url: `${BASE_URL}/docs`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
      alternates: withLocales("/docs"),
    },
  ];

  return publicRoutes;
}
