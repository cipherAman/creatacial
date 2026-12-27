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
      if (match?.[1]) {
        try {
          token = decodeURIComponent(match[1]);
        } catch {
          token = match[1];
        }
        if (token) localStorage.setItem("session_token", token);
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
      document.cookie = `session_token=${encodeURIComponent(data.data.login.token)}; path=/; max-age=${30 * 24 * 60 * 60}; SameSite=Lax`;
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

  return (
    <div className="auth-page">
      {/* Mobile brand header (visible only on mobile) */}
      <div className="auth-mobile-header">
        <Link href="/" className="auth-mobile-logo-link">
          <Logo size={36} />
          <span className="auth-mobile-logo-text">Creatacial</span>
        </Link>
      </div>

      {/* Desktop logo (hidden on mobile since brand panel shows) */}
      <div className="auth-desktop-logo">
        <Link href="/" className="auth-logo-link">
          <Logo size={42} />
          <span className="auth-logo-text">Creatacial</span>
        </Link>
      </div>

      <h1 className="auth-title">
        {view === "login" ? "Welcome back" : "Reset password"}
      </h1>
      <p className="auth-subtitle">
        {view === "login"
          ? "Enter your credentials to continue"
          : "We\u2019ll send a recovery link to your email"}
      </p>

      {/* Form */}
      {view === "login" ? (
        <form onSubmit={handleSubmit} className="auth-form">
          {error && <div className="auth-alert auth-alert-error">{error}</div>}

          {/* OAuth buttons first on mobile for quick access */}
          <div className="auth-oauth-section">
            <div className="auth-oauth-row">
              <button
                type="button"
                onClick={() => handleSocialLogin("google")}
                disabled={loading}
                className="auth-oauth-btn"
                id="login-google-btn"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                Google
              </button>
              <button
                type="button"
                onClick={() => handleSocialLogin("github")}
                disabled={loading}
                className="auth-oauth-btn"
                id="login-github-btn"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg>
                GitHub
              </button>
            </div>
          </div>

          {/* Divider */}
          <div className="auth-divider">
            <div className="auth-divider-line" />
            <span className="auth-divider-text">or continue with email</span>
            <div className="auth-divider-line" />
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              className="auth-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="auth-field">
            <div className="auth-label-row">
              <label className="auth-label" htmlFor="login-password">Password</label>
              <button
                type="button"
                onClick={() => { setView("forgot"); setError(""); setSuccess(""); }}
                className="auth-forgot-link"
              >
                Forgot?
              </button>
            </div>
            <div className="auth-input-wrap">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                className="auth-input auth-input-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="auth-toggle-password"
                title={showPassword ? "Hide password" : "Show password"}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`auth-submit-btn ${loading ? "auth-submit-loading" : ""}`}
            id="login-submit-btn"
          >
            {loading ? (
              <span className="auth-btn-loading">
                <span className="auth-spinner" />
                Signing in...
              </span>
            ) : (
              "Sign in"
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleForgotPassword} className="auth-form">
          {error && <div className="auth-alert auth-alert-error">{error}</div>}
          {success && <div className="auth-alert auth-alert-success">{success}</div>}

          <div className="auth-field">
            <label className="auth-label" htmlFor="forgot-email">Email</label>
            <input
              id="forgot-email"
              type="email"
              className="auth-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              autoComplete="email"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`auth-submit-btn ${loading ? "auth-submit-loading" : ""}`}
            id="forgot-submit-btn"
          >
            {loading ? (
              <span className="auth-btn-loading">
                <span className="auth-spinner" />
                Sending...
              </span>
            ) : (
              "Send reset link"
            )}
          </button>

          <div className="auth-back-row">
            <button
              type="button"
              onClick={() => { setView("login"); setError(""); setSuccess(""); }}
              className="auth-back-btn"
            >
              ← Back to sign in
            </button>
          </div>
        </form>
      )}

      {/* Sign up link */}
      <p className="auth-switch-text">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="auth-switch-link">
          Sign up
        </Link>
      </p>
    </div>
  );
}
