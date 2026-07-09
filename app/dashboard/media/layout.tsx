import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Media Library",
  description: "Upload, organize, and manage your media assets — images, videos, and GIFs for social media posts.",
  robots: { index: false, follow: false },
};

export default function MediaLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
