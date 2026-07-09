import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Accounts",
  description: "Connect and manage your social media accounts — Instagram, Threads, LinkedIn, Facebook, YouTube, and more.",
  robots: { index: false, follow: false },
};

export default function AccountsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
