import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Compose Post",
  description: "Create and publish social media posts across multiple platforms from a single editor.",
  robots: { index: false, follow: false },
};

export default function ComposeLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
