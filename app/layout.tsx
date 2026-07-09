import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";
import Providers from "@/components/providers";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://creatacial.com";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),

  // ─── Core ─────────────────────────────────────────────
  title: {
    default: "Creatacial — AI-Powered Social Media Management",
    template: "%s | Creatacial",
  },
  description:
    "Plan, publish, and measure across every social channel — from one place. AI-powered scheduling, analytics, and content creation for creators and brands.",
  keywords: [
    "social media management",
    "social media scheduler",
    "ai content creation",
    "social media analytics",
    "instagram scheduler",
    "threads scheduler",
    "linkedin post scheduler",
    "facebook scheduler",
    "youtube management",
    "content calendar",
    "social media automation",
    "creator tools",
    "brand management",
    "multi-platform publishing",
    "social media dashboard",
    "engagement analytics",
    "saas",
  ],
  authors: [{ name: "Creatacial", url: BASE_URL }],
  creator: "Creatacial",
  publisher: "Creatacial",

  // ─── App Links ────────────────────────────────────────
  applicationName: "Creatacial",
  referrer: "origin-when-cross-origin",
  generator: "Next.js",

  // ─── Open Graph ───────────────────────────────────────
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: ["en_IN"],
    url: BASE_URL,
    siteName: "Creatacial",
    title: "Creatacial — AI-Powered Social Media Management",
    description:
      "Grow your audience, not your workload. Plan, publish, and measure across every social channel with AI-powered tools built for modern creators.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Creatacial — Social Media Management Dashboard",
        type: "image/png",
      },
    ],
  },

  // ─── Twitter / X Card ────────────────────────────────
  twitter: {
    card: "summary_large_image",
    title: "Creatacial — AI-Powered Social Media Management",
    description:
      "Grow your audience, not your workload. AI-powered scheduling, analytics, and content creation for creators and brands.",
    images: ["/og-image.png"],
    creator: "@creatacial",
  },

  // ─── Crawlers & Indexing ──────────────────────────────
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  // ─── Verification (populate when registered) ─────────
  // verification: {
  //   google: "your-google-verification-code",
  //   yandex: "your-yandex-verification-code",
  // },

  // ─── Icons ────────────────────────────────────────────
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },

  // ─── Alternates & Locale Targeting ────────────────────
  alternates: {
    canonical: BASE_URL,
    languages: {
      "en-US": BASE_URL,
      "en-IN": BASE_URL,
      "x-default": BASE_URL,
    },
  },

  // ─── Category ─────────────────────────────────────────
  category: "technology",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={cn("h-full antialiased dark", "font-sans", geist.variable)} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />

        {/* ── Structured Data (JSON-LD) ──────────────── */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              name: "Creatacial",
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              description:
                "AI-powered social media management platform. Plan, publish, and measure across every social channel from one place.",
              url: BASE_URL,
              availableLanguage: ["en-US", "en-IN"],
              offers: [
                {
                  "@type": "Offer",
                  price: "0",
                  priceCurrency: "USD",
                  description: "Free tier available",
                  eligibleRegion: {
                    "@type": "Place",
                    name: "United States",
                  },
                },
                {
                  "@type": "Offer",
                  price: "0",
                  priceCurrency: "INR",
                  description: "Free tier available",
                  eligibleRegion: {
                    "@type": "Place",
                    name: "India",
                  },
                },
              ],
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: "4.8",
                ratingCount: "1200",
                bestRating: "5",
              },
              featureList: [
                "Multi-platform social media scheduling",
                "AI-powered content creation",
                "Unified analytics dashboard",
                "Visual content calendar",
                "Media asset management",
                "Team collaboration",
              ],
            }),
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
