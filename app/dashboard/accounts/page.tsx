"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { UsersIcon, PlusIcon, ThreadsIcon, InstagramIcon, YoutubeIcon, LinkedInIcon, FacebookIcon, CheckIcon } from "@/components/icons";
import { gql } from "@/lib/graphql-client";

interface SocialAccount {
  id: string;
  platform: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  isActive: boolean;
  connectedAt: string;
  postCount: number;
  followers: number | null;
}

const ALL_PLATFORMS = [
  { key: "THREADS", platform: "Threads", slug: "threads", icon: <ThreadsIcon size={22} />, color: "#000", bg: "rgba(0,0,0,0.06)" },
  { key: "INSTAGRAM", platform: "Instagram", slug: "instagram", icon: <InstagramIcon size={22} />, color: "#E4405F", bg: "rgba(228,64,95,0.08)" },
  { key: "YOUTUBE", platform: "YouTube", slug: "youtube", icon: <YoutubeIcon size={22} />, color: "#FF0000", bg: "rgba(255,0,0,0.08)" },
  { key: "LINKEDIN", platform: "LinkedIn", slug: "linkedin", icon: <LinkedInIcon size={22} />, color: "#0A66C2", bg: "rgba(10,102,194,0.08)" },
  { key: "FACEBOOK", platform: "Facebook", slug: "facebook", icon: <FacebookIcon size={22} />, color: "#1877F2", bg: "rgba(24,119,242,0.08)" },
];

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const router = useRouter();

  const fetchAccounts = useCallback(async (bypassCache = false, signal?: AbortSignal) => {
    try {
      const data = await gql<{ socialAccounts: SocialAccount[] }>(
        `query GetSocialAccounts($noCache: Boolean) {
           socialAccounts(noCache: $noCache) {
             id platform username displayName avatarUrl isActive connectedAt postCount followers
           }
         }`,
        { noCache: bypassCache },
        { signal }
      );
      setAccounts(data.socialAccounts);
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        setError(err.message || "Failed to load accounts");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const success = searchParams.get("success");
    const errorParam = searchParams.get("error");

    async function init() {
      if (success) {
        const platformName = success.charAt(0).toUpperCase() + success.slice(1);
        router.replace("/dashboard/accounts", { scroll: false });
        await fetchAccounts(true, controller.signal);
        if (!controller.signal.aborted) {
          setToast({ type: "success", message: `${platformName} account connected successfully!` });
        }
      } else if (errorParam) {
        let msg = errorParam;
        try {
          msg = decodeURIComponent(errorParam);
        } catch {
          // keep raw param
        }
        router.replace("/dashboard/accounts", { scroll: false });
        await fetchAccounts(false, controller.signal);
        if (!controller.signal.aborted) {
          setToast({ type: "error", message: `Connection failed: ${msg.replace(/_/g, " ")}` });
        }
      } else {
        await fetchAccounts(false, controller.signal);
      }
    }

    void init();
    return () => controller.abort();
  }, [searchParams, router, fetchAccounts]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);


  const handleConnect = (slug: string) => {
    // Redirect user to initiation route
    window.location.assign(`/api/auth/social/${slug}`);
  };

  const handleDisconnect = async (accountId: string) => {
    if (!confirm("Are you sure you want to disconnect this account?")) return;
    setActionLoading(accountId + "_disconnect");
    try {
      await gql(`
        mutation DisconnectAccount($accountId: String!) {
          disconnectSocialAccount(accountId: $accountId)
        }
      `, { accountId });
      await fetchAccounts();
    } catch (err: any) {
      setToast({ type: "error", message: err.message || "Failed to disconnect account" });
    } finally {
      setActionLoading(null);
    }
  };

  const handleSync = async (accountId: string) => {
    setActionLoading(accountId + "_sync");
    try {
      await gql(`
        mutation SyncAnalytics($accountId: String!) {
          syncAccountAnalytics(accountId: $accountId)
        }
      `, { accountId });
      // Refetch with cache bypass to get fresh follower count
      await fetchAccounts(true);
      setToast({ type: "success", message: "Followers synced successfully!" });
    } catch (err: any) {
      setToast({ type: "error", message: err.message || "Sync failed" });
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", minHeight: 400 }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 15 }}>Loading connections...</div>
      </div>
    );
  }

  // Split into connected keys and not connected platforms
  const connectedKeys = new Set(accounts.map((a) => a.platform));
  const availableToConnect = ALL_PLATFORMS.filter((p) => !connectedKeys.has(p.key));

  return (
    <div>
      <div className="animate-fade-in" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>
            <UsersIcon size={24} /> Connected Accounts
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
            Manage your social platform connections.
          </p>
        </div>
      </div>

      {error && (
        <div style={{ padding: 14, borderRadius: "var(--radius-md)", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--error)", marginBottom: 24 }}>
          {error}
        </div>
      )}

      {/* Toast notification */}
      {toast && (
        <div
          className="animate-fade-in"
          role="status"
          style={{
            position: "fixed", bottom: 20, right: 20, zIndex: 9999,
            maxWidth: "calc(100vw - 40px)",
            display: "flex", alignItems: "center", gap: 10,
            padding: "12px 18px", borderRadius: "var(--radius-md)",
            background: toast.type === "success" ? "#f0fdf4" : "#fef2f2",
            border: `1px solid ${toast.type === "success" ? "#bbf7d0" : "#fecaca"}`,
            color: toast.type === "success" ? "#15803d" : "#b91c1c",
            fontSize: 14, fontWeight: 500, boxShadow: "var(--shadow-lg)",
          }}
        >
          {toast.type === "success" ? <CheckIcon size={16} /> : null}
          {toast.message}
        </div>
      )}

      {/* Connected */}
      <div className="animate-fade-in-up stagger-1" style={{ marginBottom: 32 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.05em" }}>Active Connections</h3>
        
        {accounts.length === 0 ? (
          <div className="glass-card" style={{ padding: 32, textAlign: "center", color: "var(--text-muted)", fontSize: 14 }}>
            No accounts connected yet. Add one of the available platforms below.
          </div>
        ) : (
          <div className="responsive-cards-grid">
            {accounts.map(acc => {
              const meta = ALL_PLATFORMS.find(p => p.key === acc.platform);
              return (
                <div key={acc.id} className="glass-card" style={{ padding: 18, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: meta?.bg || "rgba(0,0,0,0.06)", display: "flex", alignItems: "center", justifyContent: "center", color: meta?.color || "#000", flexShrink: 0 }}>
                    {meta?.icon || <UsersIcon size={22} />}
                  </div>
                  <div style={{ flex: "1 1 150px", minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>{meta?.platform || acc.platform}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{acc.username}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 7, flexWrap: "wrap" }}>
                      {acc.followers != null ? (
                        <span style={{ fontSize: 12, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                          {acc.followers >= 1_000_000
                            ? `${(acc.followers / 1_000_000).toFixed(1)}M`
                            : acc.followers >= 1_000
                            ? `${(acc.followers / 1_000).toFixed(1)}K`
                            : acc.followers.toLocaleString()}
                          <span style={{ fontWeight: 400, color: "var(--text-muted)", marginLeft: 3 }}>followers</span>
                        </span>
                      ) : (
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>— followers</span>
                      )}
                      <span style={{ color: "var(--border)", fontSize: 10 }}>·</span>
                      <span style={{ fontSize: 12, color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>{acc.postCount} posts</span>
                      <span className="badge badge-success" style={{ fontSize: 9 }}>Connected</span>
                    </div>
                  </div>
                  {/* Action buttons */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, flexShrink: 0 }}>
                    <button
                      onClick={() => handleSync(acc.id)}
                      disabled={actionLoading === acc.id + "_sync" || actionLoading === acc.id + "_disconnect"}
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: 11, color: "var(--primary-400)", minWidth: 64 }}
                      title="Pull latest follower count"
                    >
                      {actionLoading === acc.id + "_sync" ? "Syncing…" : "↻ Sync"}
                    </button>
                    <button
                      onClick={() => handleDisconnect(acc.id)}
                      disabled={actionLoading === acc.id + "_disconnect" || actionLoading === acc.id + "_sync"}
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: 11, color: "var(--error)", minWidth: 64 }}
                    >
                      {actionLoading === acc.id + "_disconnect" ? "…" : "Disconnect"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Available to connect */}
      <div className="animate-fade-in-up stagger-3">
        <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.05em" }}>Available Platforms</h3>
        
        {availableToConnect.length === 0 ? (
          <div className="glass-card" style={{ padding: 32, textAlign: "center", color: "var(--text-muted)", fontSize: 14 }}>
            All available platforms are connected!
          </div>
        ) : (
          <div className="responsive-cards-grid">
            {availableToConnect.map(p => (
              <div key={p.key} className="glass-card" style={{ padding: 18, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14 }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: p.bg, display: "flex", alignItems: "center", justifyContent: "center", color: p.color, flexShrink: 0 }}>
                  {p.icon}
                </div>
                <div style={{ flex: "1 1 120px", minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{p.platform}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Not connected</div>
                </div>
                <button 
                  onClick={() => handleConnect(p.slug)}
                  className="btn btn-primary btn-sm"
                >
                  <PlusIcon size={14} /> Connect
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
