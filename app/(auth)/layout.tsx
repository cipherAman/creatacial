import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Log in to your Creatacial account to manage social media, schedule posts, and track analytics across all your channels.",
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#fff",
    }}>
      <div style={{ width: "100%", maxWidth: 380, padding: "0 20px" }}>
        {children}
      </div>
    </div>
  );
}
