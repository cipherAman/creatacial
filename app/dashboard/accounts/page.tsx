"use client";

import { useState, useEffect } from "react";
import { UsersIcon, PlusIcon, TwitterIcon, InstagramIcon, YoutubeIcon, LinkedInIcon, FacebookIcon } from "@/components/icons";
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
}

const ALL_PLATFORMS = [
  { key: "TWITTER", platform: "X (Twitter)", slug: "twitter", icon: <TwitterIcon size={22} />, color: "#fff", bg: "rgba(255,255,255,0.06)" },
  { key: "INSTAGRAM", platform: "Instagram", slug: "instagram", icon: <InstagramIcon size={22} />, color: "#E4405F", bg: "rgba(228,64,95,0.08)" },
  { key: "YOUTUBE", platform: "YouTube", slug: "youtube", icon: <YoutubeIcon size={22} />, color: "#FF0000", bg: "rgba(255,0,0,0.08)" },
  { key: "LINKEDIN", platform: "LinkedIn", slug: "linkedin", icon: <LinkedInIcon size={22} />, color: "#0A66C2", bg: "rgba(10,102,194,0.08)" },
  { key: "FACEBOOK", platform: "Facebook", slug: "facebook", icon: <FacebookIcon size={22} />, color: "#1877F2", bg: "rgba(24,119,242,0.08)" },
];

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchAccounts = async () => {
    try {
      const data = await gql<{ socialAccounts: SocialAccount[] }>(`
        query GetSocialAccounts {
          socialAccounts {
            id
            platform
            username
            displayName
            avatarUrl
            isActive
            connectedAt
            postCount
          }
        }
      `);
      setAccounts(data.socialAccounts);
    } catch (err: any) {
      setError(err.message || "Failed to load accounts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setTimeout(() => {
      fetchAccounts();
    }, 0);
  }, []);

  const handleConnect = (slug: string) => {
    // Redirect user to initiation route
    window.location.assign(`/api/auth/social/${slug}`);
  };

  const handleDisconnect = async (accountId: string) => {
    if (!confirm("Are you sure you want to disconnect this account?")) return;
    setActionLoading(accountId);
    try {
      await gql(`
        mutation DisconnectAccount($accountId: String!) {
          disconnectSocialAccount(accountId: $accountId)
        }
      `, { accountId });
      await fetchAccounts();
    } catch (err: any) {
      alert(err.message || "Failed to disconnect account");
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

      {/* Connected */}
      <div className="animate-fade-in-up stagger-1" style={{ marginBottom: 32 }}>
        <h3 style={{ fontSize: 14, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.05em" }}>Active Connections</h3>
        
        {accounts.length === 0 ? (
          <div className="glass-card" style={{ padding: 32, textAlign: "center", color: "var(--text-muted)", fontSize: 14 }}>
            No accounts connected yet. Add one of the available platforms below.
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
            {accounts.map(acc => {
              const meta = ALL_PLATFORMS.find(p => p.key === acc.platform);
              return (
                <div key={acc.id} className="glass-card" style={{ padding: 20, display: "flex", alignItems: "center", gap: 16 }}>
                  <div style={{ width: 48, height: 48, borderRadius: 12, background: meta?.bg || "rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "center", color: meta?.color || "#fff" }}>
                    {meta?.icon || <UsersIcon size={22} />}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>{meta?.platform || acc.platform}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>@{acc.username}</div>
                    <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                      <span className="font-mono-stat" style={{ fontSize: 12 }}>{acc.postCount} posts</span>
                      <span className="badge badge-success" style={{ fontSize: 9 }}>Connected</span>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleDisconnect(acc.id)}
                    disabled={actionLoading === acc.id}
                    className="btn btn-ghost btn-sm" 
                    style={{ fontSize: 11, color: "var(--error)" }}
                  >
                    {actionLoading === acc.id ? "..." : "Disconnect"}
                  </button>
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
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
            {availableToConnect.map(p => (
              <div key={p.key} className="glass-card" style={{ padding: 20, display: "flex", alignItems: "center", gap: 16 }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: p.bg, display: "flex", alignItems: "center", justifyContent: "center", color: p.color }}>
                  {p.icon}
                </div>
                <div style={{ flex: 1 }}>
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
