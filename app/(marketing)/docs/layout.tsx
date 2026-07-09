import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "Complete documentation for Creatacial — learn how to connect social accounts, schedule posts, use AI content tools, and analyze your social media performance.",
  openGraph: {
    title: "Documentation | Creatacial",
    description:
      "Guides, API references, and tutorials for the Creatacial social media management platform.",
  },
};

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
