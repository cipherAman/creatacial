import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Content Calendar",
  description: "Visualize and plan your social media content schedule with the drag-and-drop calendar.",
  robots: { index: false, follow: false },
};

export default function CalendarLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
