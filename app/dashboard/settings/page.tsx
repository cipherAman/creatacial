"use client";

import { useState, useEffect } from "react";
import { SettingsIcon } from "@/components/icons";
import { gql } from "@/lib/graphql-client";

interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  createdAt: string;
  workspaceCount: number;
}

const TABS = ["General", "Notifications", "Billing", "Team", "API Keys", "Security"];

export default function SettingsPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState("General");
  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // Notifications state
  const [notifWeekly, setNotifWeekly] = useState(true);
  const [notifSecurity, setNotifSecurity] = useState(true);
  const [notifNewFeature, setNotifNewFeature] = useState(false);
  const [notifNewComment, setNotifNewComment] = useState(true);
  const [notifCommentReplyAlerts, setNotifCommentReplyAlerts] = useState(true);

  // Security state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // API Keys state
  const [apiKeys, setApiKeys] = useState<{ id: string; name: string; key: string; createdAt: string }[]>([
    { id: "1", name: "Production Key", key: "cr_live_••••••••••••••••34a1", createdAt: "2026-06-20" }
  ]);
  const [newKeyName, setNewKeyName] = useState("");

  // Team state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("MEMBER");
  const [teamMembers, setTeamMembers] = useState([
    { id: "1", name: "You", email: "test@creatacial.com", role: "OWNER", status: "ACTIVE" }
  ]);

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await gql<{
          me: UserProfile;
          workspaceMembers: { id: string; name: string | null; email: string; role: string; status: string }[];
        }>(`
          query GetProfileAndMembers {
            me {
              id
              email
              name
              avatarUrl
              createdAt
              workspaceCount
            }
            workspaceMembers {
              id
              name
              email
              role
              status
            }
          }
        `);
        setProfile(data.me);
        setName(data.me.name || "");
        setAvatarUrl(data.me.avatarUrl || "");
        setTeamMembers(data.workspaceMembers.map(m => ({
          id: m.id,
          name: m.name || m.email.split("@")[0] || "Pending User",
          email: m.email,
          role: m.role,
          status: m.status
        })));
      } catch (err: any) {
        setError(err.message || "Failed to load profile");
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, []);

  const handleSaveGeneral = async () => {
    setSubmitting(true);
    setError("");
    setSuccess(false);
    try {
      const data = await gql<{ updateProfile: UserProfile }>(`
        mutation UpdateUserProfile($name: String, $avatarUrl: String) {
          updateProfile(name: $name, avatarUrl: $avatarUrl) {
            id
            email
            name
            avatarUrl
          }
        }
      `, { name, avatarUrl });
      setProfile((prev) => {
        const updated = prev ? { ...prev, name: data.updateProfile.name, avatarUrl: data.updateProfile.avatarUrl } : null;
        if (updated) {
          try {
            localStorage.setItem("cached_user_profile", JSON.stringify(updated));
          } catch {
            // ignore storage errors
          }
        }
        return updated;
      });
      setSuccess(true);
      setTimeout(() => setSuccess(false), 5000);
    } catch (err: any) {
      setError(err.message || "Failed to update profile");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveNotifications = () => {
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 4000);
    }, 800);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess(false);
    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("All fields are required");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match");
      return;
    }
    setSubmitting(true);
    try {
      await gql(`
        mutation UpdateUserPassword($currentPassword: String!, $newPassword: String!) {
          updatePassword(currentPassword: $currentPassword, newPassword: $newPassword)
        }
      `, { currentPassword, newPassword });
      setSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setSuccess(false), 5000);
    } catch (err: any) {
      setError(err.message || "Failed to update password");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateApiKey = () => {
    if (!newKeyName.trim()) return;
    const newKey = {
      id: Math.random().toString(36).substring(7),
      name: newKeyName,
      key: `cr_live_${Math.random().toString(36).substring(2, 10)}••••••••••••`,
      createdAt: new Date().toISOString().split("T")[0]!,
    };
    setApiKeys([...apiKeys, newKey]);
    setNewKeyName("");
  };

  const handleRevokeKey = (id: string) => {
    setApiKeys(apiKeys.filter(k => k.id !== id));
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setSubmitting(true);
    setError("");
    setSuccess(false);
    try {
      const data = await gql<{
        inviteWorkspaceMember: { id: string; name: string | null; email: string; role: string; status: string };
      }>(`
        mutation InviteMember($email: String!, $role: String!) {
          inviteWorkspaceMember(email: $email, role: $role) {
            id
            name
            email
            role
            status
          }
        }
      `, { email: inviteEmail, role: inviteRole });

      const newMember = data.inviteWorkspaceMember;
      setTeamMembers((prev) => [
        ...prev,
        {
          id: newMember.id,
          name: newMember.name || newMember.email.split("@")[0] || "Pending User",
          email: newMember.email,
          role: newMember.role,
          status: newMember.status,
        }
      ]);
      setInviteEmail("");
      setSuccess(true);
      setTimeout(() => setSuccess(false), 5000);
    } catch (err: any) {
      setError(err.message || "Failed to invite teammate");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", minHeight: 400 }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 15 }}>Loading profile settings...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="animate-fade-in" style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>
          <SettingsIcon size={24} /> Settings
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
          Manage your account, workspace, and app preferences.
        </p>
      </div>

      <div className="settings-grid" style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 24 }}>
        {/* Sidebar */}
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {TABS.map((item) => (
            <button
              key={item}
              onClick={() => {
                setActiveTab(item);
                setError("");
                setSuccess(false);
              }}
              className={`sidebar-link ${activeTab === item ? "sidebar-link-active" : ""}`}
              style={{
                margin: 0,
                fontSize: 13,
                textAlign: "left",
                padding: "10px 16px",
                borderRadius: "var(--radius-md)",
                cursor: "pointer",
                border: "none",
              }}
            >
              {item}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="card animate-fade-in-up stagger-1" style={{ padding: 28 }}>
          <h3 style={{ fontSize: 18, fontWeight: 600, marginBottom: 24 }}>{activeTab} Settings</h3>

          {error && (
            <div style={{ padding: 12, borderRadius: "var(--radius-md)", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--error)", marginBottom: 20 }}>
              {error}
            </div>
          )}

          {success && (
            <div style={{ padding: 12, borderRadius: "var(--radius-md)", background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)", color: "var(--success)", marginBottom: 20 }}>
              Action completed successfully!
            </div>
          )}

          {/* TAB 1: GENERAL */}
          {activeTab === "General" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div>
                <label className="input-label" htmlFor="settings-name">Display Name</label>
                <input
                  id="settings-name"
                  type="text"
                  className="input dashed-zone"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{ maxWidth: 400 }}
                />
              </div>
              <div>
                <label className="input-label" htmlFor="settings-email">Email Address</label>
                <input
                  id="settings-email"
                  type="email"
                  className="input dashed-zone"
                  value={profile?.email || ""}
                  disabled
                  style={{ maxWidth: 400, opacity: 0.6, cursor: "not-allowed" }}
                />
              </div>
              <div>
                <label className="input-label" htmlFor="settings-avatar">Avatar URL</label>
                <input
                  id="settings-avatar"
                  type="text"
                  className="input dashed-zone"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://example.com/avatar.png"
                  style={{ maxWidth: 400 }}
                />
              </div>
              <div>
                <label className="input-label">Workspaces</label>
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                  You are currently a member of <strong>{profile?.workspaceCount || 0}</strong> workspace(s).
                </div>
              </div>

              <div style={{ borderTop: "1px solid var(--border)", paddingTop: 20, display: "flex", gap: 10 }}>
                <button
                  onClick={handleSaveGeneral}
                  disabled={submitting}
                  className="btn btn-primary"
                >
                  {submitting ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: NOTIFICATIONS */}
          {activeTab === "Notifications" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <p style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 10 }}>
                Choose when and how you want to receive emails.
              </p>

              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={notifWeekly}
                    onChange={(e) => setNotifWeekly(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: "var(--primary-500)" }}
                  />
                  <div>
                    <span style={{ fontSize: 14, fontWeight: 500, display: "block" }}>Weekly Analytics Summary</span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Get a summary of your social platforms&apos; performance once a week.</span>
                  </div>
                </label>

                <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={notifSecurity}
                    onChange={(e) => setNotifSecurity(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: "var(--primary-500)" }}
                  />
                  <div>
                    <span style={{ fontSize: 14, fontWeight: 500, display: "block" }}>Security Alerts</span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Receive emails about login attempts from new devices or password changes.</span>
                  </div>
                </label>

                <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={notifNewFeature}
                    onChange={(e) => setNotifNewFeature(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: "var(--primary-500)" }}
                  />
                  <div>
                    <span style={{ fontSize: 14, fontWeight: 500, display: "block" }}>Product & Feature Updates</span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Be the first to hear about new tools and updates.</span>
                  </div>
                </label>

                <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={notifNewComment}
                    onChange={(e) => setNotifNewComment(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: "var(--primary-500)" }}
                  />
                  <div>
                    <span style={{ fontSize: 14, fontWeight: 500, display: "block" }}>New Comment Notifications</span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Get notified instantly in your Inbox when a new comment is detected on any of your channels.</span>
                  </div>
                </label>

                <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={notifCommentReplyAlerts}
                    onChange={(e) => setNotifCommentReplyAlerts(e.target.checked)}
                    style={{ width: 18, height: 18, accentColor: "var(--primary-500)" }}
                  />
                  <div>
                    <span style={{ fontSize: 14, fontWeight: 500, display: "block" }}>AI Urgent Comment & Reply Alerts</span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Highlight comments with high priority, including those matching localized dialects (e.g. Hinglish) asking questions.</span>
                  </div>
                </label>
              </div>

              <div style={{ borderTop: "1px solid var(--border)", paddingTop: 20 }}>
                <button
                  onClick={handleSaveNotifications}
                  disabled={submitting}
                  className="btn btn-primary"
                >
                  {submitting ? "Saving..." : "Save Preferences"}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: BILLING */}
          {activeTab === "Billing" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div style={{ background: "var(--bg-hover)", padding: 20, borderRadius: "var(--radius-lg)", border: "1px solid var(--border)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 13, color: "var(--text-muted)" }}>CURRENT PLAN</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)", marginTop: 2 }}>Free Tier Plan</div>
                  </div>
                  <span className="badge badge-warning" style={{ fontSize: 11 }}>Active</span>
                </div>
                <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0 }}>
                  Access basic AI drafting, 1 social account connection, and standard schedule calendar features.
                </p>
              </div>

              <div>
                <h4 style={{ fontSize: 15, fontWeight: 600, marginBottom: 12 }}>Available Plans</h4>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
                  <div style={{ border: "1px solid var(--border)", padding: 16, borderRadius: "var(--radius-md)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>Creator Pro</div>
                      <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8 }}>$19 <span style={{ fontSize: 12, fontWeight: 400, color: "var(--text-muted)" }}>/ mo</span></div>
                      <ul style={{ fontSize: 12, color: "var(--text-secondary)", paddingLeft: 16, marginTop: 12, display: "flex", flexDirection: "column", gap: 4 }}>
                        <li>Unlimited AI suggestions</li>
                        <li>Connect up to 5 social channels</li>
                        <li>Full analytics and growth charts</li>
                      </ul>
                    </div>
                    <button className="btn btn-primary btn-sm" style={{ marginTop: 16, width: "100%", justifyContent: "center" }} disabled>
                      Upgrade Plan (Stripe Offline)
                    </button>
                  </div>

                  <div style={{ border: "1px solid var(--border)", padding: 16, borderRadius: "var(--radius-md)", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>Business Scale</div>
                      <div style={{ fontSize: 24, fontWeight: 700, marginTop: 8 }}>$49 <span style={{ fontSize: 12, fontWeight: 400, color: "var(--text-muted)" }}>/ mo</span></div>
                      <ul style={{ fontSize: 12, color: "var(--text-secondary)", paddingLeft: 16, marginTop: 12, display: "flex", flexDirection: "column", gap: 4 }}>
                        <li>Collaborative team management</li>
                        <li>Unlimited accounts & postings</li>
                        <li>Priority publishing workers</li>
                      </ul>
                    </div>
                    <button className="btn btn-primary btn-sm" style={{ marginTop: 16, width: "100%", justifyContent: "center" }} disabled>
                      Upgrade Plan (Stripe Offline)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: TEAM */}
          {activeTab === "Team" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                Invite teammates to collaborate on drafting and managing your posts.
              </p>

              <form onSubmit={handleInviteMember} style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end", marginBottom: 10 }}>
                <div style={{ flex: "1 1 220px" }}>
                  <label className="input-label" htmlFor="invite-email">Teammate Email</label>
                  <input
                    id="invite-email"
                    type="email"
                    required
                    className="input dashed-zone"
                    placeholder="teammate@company.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </div>
                <div>
                  <label className="input-label" htmlFor="invite-role">Role</label>
                  <select
                    id="invite-role"
                    className="input dashed-zone"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    style={{ width: 120, height: 42 }}
                  >
                    <option value="MEMBER">Member</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary" style={{ height: 42 }}>
                  Send Invite
                </button>
              </form>

              <div>
                <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Active Members</h4>
                <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-md)", overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 400 }}>
                    <thead>
                      <tr style={{ background: "var(--bg-hover)", borderBottom: "1px solid var(--border)", textAlign: "left" }}>
                        <th style={{ padding: 12 }}>Name / Email</th>
                        <th style={{ padding: 12 }}>Role</th>
                        <th style={{ padding: 12 }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teamMembers.map((member) => (
                        <tr key={member.id} style={{ borderBottom: "1px solid var(--border)" }}>
                          <td style={{ padding: 12 }}>
                            <div style={{ fontWeight: 500 }}>{member.name}</div>
                            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{member.email}</div>
                          </td>
                          <td style={{ padding: 12, fontSize: 12 }}>{member.role}</td>
                          <td style={{ padding: 12 }}>
                            <span className={`badge ${member.status === "ACTIVE" ? "badge-success" : "badge-warning"}`}>
                              {member.status.toLowerCase()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: API KEYS */}
          {activeTab === "API Keys" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                API Keys allow external developers or automations to programmatically publish contents via your workspace.
              </p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
                <div style={{ flex: "1 1 220px" }}>
                  <label className="input-label" htmlFor="key-name">Key Name</label>
                  <input
                    id="key-name"
                    type="text"
                    className="input dashed-zone"
                    placeholder="e.g. Zapier Connection"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                  />
                </div>
                <button onClick={handleGenerateApiKey} className="btn btn-primary" style={{ height: 42 }}>
                  Generate Key
                </button>
              </div>

              <div>
                <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Active API Keys</h4>
                {apiKeys.length === 0 ? (
                  <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13, border: "1px dashed var(--border)", borderRadius: "var(--radius-md)" }}>
                    No API keys generated yet.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {apiKeys.map((key) => (
                      <div key={key.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", border: "1px solid var(--border)", padding: 14, borderRadius: "var(--radius-md)", background: "var(--bg-hover)" }}>
                        <div>
                          <div style={{ fontWeight: 500, fontSize: 13 }}>{key.name}</div>
                          <code style={{ fontSize: 12, background: "var(--bg-surface)", border: "1px solid var(--border)", padding: "2px 6px", borderRadius: 4, display: "inline-block", marginTop: 4 }}>{key.key}</code>
                          <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>Created on {key.createdAt}</div>
                        </div>
                        <button onClick={() => handleRevokeKey(key.id)} className="btn" style={{ background: "rgba(239,68,68,0.15)", color: "var(--error)", border: "none", fontSize: 12, padding: "6px 12px", cursor: "pointer", borderRadius: "var(--radius-md)" }}>
                          Revoke
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: SECURITY */}
          {activeTab === "Security" && (
            <form onSubmit={handleUpdatePassword} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div>
                <label className="input-label" htmlFor="curr-pwd">Current Password</label>
                <input
                  id="curr-pwd"
                  type="password"
                  required
                  className="input dashed-zone"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  style={{ maxWidth: 400 }}
                />
              </div>

              <div>
                <label className="input-label" htmlFor="new-pwd">New Password</label>
                <input
                  id="new-pwd"
                  type="password"
                  required
                  minLength={8}
                  className="input dashed-zone"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  style={{ maxWidth: 400 }}
                />
              </div>

              <div>
                <label className="input-label" htmlFor="confirm-pwd">Confirm New Password</label>
                <input
                  id="confirm-pwd"
                  type="password"
                  required
                  minLength={8}
                  className="input dashed-zone"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{ maxWidth: 400 }}
                />
              </div>

              <div style={{ borderTop: "1px solid var(--border)", paddingTop: 20 }}>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary"
                >
                  {submitting ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  );
}
