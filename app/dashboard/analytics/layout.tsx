import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analytics",
  description: "Track engagement, reach, followers, and performance across all your connected social platforms.",
  robots: { index: false, follow: false },
};

export default function AnalyticsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
