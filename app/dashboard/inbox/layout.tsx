import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Inbox",
  description: "Unified inbox for social media notifications, messages, and engagement across all connected accounts.",
  robots: { index: false, follow: false },
};

export default function InboxLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
