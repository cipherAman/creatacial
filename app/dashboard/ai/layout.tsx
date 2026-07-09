import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Assistant",
  description: "Generate social media content, captions, and ideas with the Creatacial AI assistant.",
  robots: { index: false, follow: false },
};

export default function AiLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
