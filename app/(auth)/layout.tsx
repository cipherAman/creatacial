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
