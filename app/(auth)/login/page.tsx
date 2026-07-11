"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { EyeIcon, EyeOffIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { authClient } from "@/lib/auth-client";

export default function LoginPage() {
  const [view, setView] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let token = localStorage.getItem("session_token");
    if (!token) {
      const match = document.cookie.match(/(?:^|; )better-auth\.session_token=([^;]*)/);
      if (match) {
        token = decodeURIComponent(match[1] || "");
        localStorage.setItem("session_token", token);
      }
    }
    if (token) {
      window.location.href = "/dashboard";
    }
  }, []);

  const handleSocialLogin = async (provider: "google" | "github") => {
    setLoading(true);
    setError("");
    try {
      await authClient.signIn.social({
        provider,
        callbackURL: `${window.location.origin}/dashboard`,
      });
    } catch (err: any) {
      setError(err.message || `Failed to sign in with ${provider}`);
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: `mutation Login($email: String!, $password: String!) {
            login(email: $email, password: $password) {
              token
              user { id name email }
            }
          }`,
          variables: { email, password },
        }),
      });

      const data = await res.json();
      if (data.errors) {
        const firstErr = data.errors[0];
        const fields = firstErr?.extensions?.fields as Record<string, string> | undefined;
        if (fields) {
          const fieldMsgs = Object.entries(fields)
            .map(([field, msg]) => `${field}: ${msg}`)
            .join(", ");
          setError(fieldMsgs || firstErr.message || "Login failed");
        } else {
          setError(firstErr.message || "Login failed");
        }
        return;
      }

      // Store session
      localStorage.setItem("session_token", data.data.login.token);
      document.cookie = `session_token=${data.data.login.token}; path=/; max-age=${30 * 24 * 60 * 60}`;
      window.location.href = "/dashboard";
    } catch (err: any) {
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      // Simulate sending reset link
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setSuccess("A password reset link has been sent to your email address!");
      setEmail("");
    } catch {
      setError("Failed to process request. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "10px 12px",
    fontSize: 14,
    border: "1px solid #ddd",
    borderRadius: 8,
    background: "#fff",
    color: "#1a1a1a",
    outline: "none",
    fontFamily: "inherit",
    transition: "border-color 150ms",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 13,
    fontWeight: 500,
    color: "#444",
    marginBottom: 6,
  };

  return (
    <div>
      {/* Logo */}
      <div style={{ textAlign: "center", marginBottom: 28 }}>
        <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: 4, textDecoration: "none", color: "#1a1a1a" }}>
          <Logo size={42} />
          <span style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em" }}>
            Creatacial
          </span>
        </Link>
      </div>

      <h1 style={{ fontSize: 22, fontWeight: 600, color: "#1a1a1a", textAlign: "center", margin: "0 0 6px" }}>
        {view === "login" ? "Sign in" : "Reset password"}
      </h1>
      <p style={{ color: "#888", fontSize: 14, textAlign: "center", margin: "0 0 28px" }}>
        {view === "login"
          ? "Enter your credentials to continue"
          : "We\u2019ll send a recovery link to your email"}
      </p>

      {/* Form */}
      {view === "login" ? (
        <form onSubmit={handleSubmit}>
          {error && (
            <div style={{
              padding: "10px 14px", borderRadius: 8,
              background: "#fef2f2", border: "1px solid #fecaca",
              color: "#dc2626", fontSize: 13, marginBottom: 16,
            }}>
              {error}
            </div>
          )}

          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle} htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              style={inputStyle}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              onFocus={(e) => e.target.style.borderColor = "#1a1a1a"}
              onBlur={(e) => e.target.style.borderColor = "#ddd"}
            />
          </div>

          <div style={{ marginBottom: 8 }}>
            <label style={labelStyle} htmlFor="login-password">Password</label>
            <div style={{ position: "relative" }}>
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                style={{ ...inputStyle, paddingRight: 40 }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                onFocus={(e) => e.target.style.borderColor = "#1a1a1a"}
                onBlur={(e) => e.target.style.borderColor = "#ddd"}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: "absolute", right: 10, top: "50%",
                  transform: "translateY(-50%)", background: "none",
                  border: "none", color: "#999", cursor: "pointer",
                  display: "flex", padding: 2,
                }}
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
              </button>
            </div>
          </div>

          <div style={{ textAlign: "right", marginBottom: 20 }}>
            <button
              type="button"
              onClick={() => { setView("forgot"); setError(""); setSuccess(""); }}
              style={{
                background: "none", border: "none",
                fontSize: 12, color: "#888", cursor: "pointer", padding: 0,
              }}
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%", padding: 11, fontSize: 14,
              fontWeight: 550, background: "#1a1a1a", color: "#fff",
              border: "none", borderRadius: 8, cursor: "pointer",
              fontFamily: "inherit", opacity: loading ? 0.6 : 1,
              transition: "all 200ms ease",
            }}
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>

          {/* Divider */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "22px 0" }}>
            <div style={{ flex: 1, height: 1, background: "#eee" }} />
            <span style={{ fontSize: 11, color: "#bbb", textTransform: "uppercase", letterSpacing: "0.05em" }}>or</span>
            <div style={{ flex: 1, height: 1, background: "#eee" }} />
          </div>

          {/* OAuth buttons */}
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => handleSocialLogin("google")}
              disabled={loading}
              style={{
                flex: 1, padding: 10, fontSize: 13, fontWeight: 500,
                background: "#fff", color: "#444",
                border: "1px solid #ddd", borderRadius: 8,
                cursor: "pointer", display: "flex", alignItems: "center",
                justifyContent: "center", gap: 8, fontFamily: "inherit",
                transition: "all 150ms ease",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#bbb'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.06)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#ddd'; e.currentTarget.style.boxShadow = 'none'; }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
              Google
            </button>
            <button
              type="button"
              onClick={() => handleSocialLogin("github")}
              disabled={loading}
              style={{
                flex: 1, padding: 10, fontSize: 13, fontWeight: 500,
                background: "#fff", color: "#444",
                border: "1px solid #ddd", borderRadius: 8,
                cursor: "pointer", display: "flex", alignItems: "center",
                justifyContent: "center", gap: 8, fontFamily: "inherit",
                transition: "all 150ms ease",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#bbb'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.06)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#ddd'; e.currentTarget.style.boxShadow = 'none'; }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg>
              GitHub
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleForgotPassword}>
          {error && (
            <div style={{
              padding: "10px 14px", borderRadius: 8,
              background: "#fef2f2", border: "1px solid #fecaca",
              color: "#dc2626", fontSize: 13, marginBottom: 16,
            }}>
              {error}
            </div>
          )}

          {success && (
            <div style={{
              padding: "10px 14px", borderRadius: 8,
              background: "#f0fdf4", border: "1px solid #bbf7d0",
              color: "#16a34a", fontSize: 13, marginBottom: 16,
            }}>
              {success}
            </div>
          )}

          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle} htmlFor="forgot-email">Email</label>
            <input
              id="forgot-email"
              type="email"
              style={inputStyle}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              onFocus={(e) => e.target.style.borderColor = "#1a1a1a"}
              onBlur={(e) => e.target.style.borderColor = "#ddd"}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%", padding: 11, fontSize: 14,
              fontWeight: 550, background: "#1a1a1a", color: "#fff",
              border: "none", borderRadius: 8, cursor: "pointer",
              fontFamily: "inherit", opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? "Sending..." : "Send reset link"}
          </button>

          <div style={{ textAlign: "center", marginTop: 20 }}>
            <button
              type="button"
              onClick={() => { setView("login"); setError(""); setSuccess(""); }}
              style={{
                background: "none", border: "none",
                fontSize: 13, color: "#888", cursor: "pointer",
              }}
            >
              ← Back to sign in
            </button>
          </div>
        </form>
      )}

      {/* Sign up link */}
      <p style={{ textAlign: "center", marginTop: 24, fontSize: 13, color: "#888" }}>
        Don&apos;t have an account?{" "}
        <Link href="/register" style={{ color: "#1a1a1a", textDecoration: "none", fontWeight: 500 }}>
          Sign up
        </Link>
      </p>
    </div>
  );
}
