"use client";

import { useState, useEffect } from "react";
import { InboxIcon, ThreadsIcon, InstagramIcon, YoutubeIcon, LinkedInIcon, FacebookIcon, SparklesIcon } from "@/components/icons";
import { gql } from "@/lib/graphql-client";

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  read: boolean;
  createdAt: string;
}

interface Reply {
  id: string;
  authorName: string;
  authorUsername: string;
  text: string;
  createdAt: string;
}

interface Comment {
  id: string;
  platform: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  postTitle: string;
  text: string;
  createdAt: string;
  replies: Reply[];
}

const MOCK_COMMENTS: Comment[] = [
  {
    id: "c-1",
    platform: "THREADS",
    authorName: "Sarah Jenkins",
    authorUsername: "sarah_codes",
    authorAvatar: "",
    postTitle: "AI is moving faster than ever. If you're not...",
    text: "This is a great thread, very informative! Do you guys support scheduling video uploads to Threads too?",
    createdAt: "2026-07-03T18:45:00Z",
    replies: [
      {
        id: "r-1-1",
        authorName: "Demo Creator",
        authorUsername: "demo_creator",
        text: "Thanks Sarah! Yes, you can upload and schedule MP4 videos directly from the Composer.",
        createdAt: "2026-07-03T18:50:00Z"
      }
    ]
  },
  {
    id: "c-2",
    platform: "LINKEDIN",
    authorName: "David Chen",
    authorUsername: "davidchen-pm",
    authorAvatar: "",
    postTitle: "Are you still manually posting to every social...",
    text: "Excellent strategies on automating posts. Our team saved about 5 hours this week using this approach.",
    createdAt: "2026-07-03T16:20:00Z",
    replies: []
  },
  {
    id: "c-3",
    platform: "YOUTUBE",
    authorName: "CodingWithAlex",
    authorUsername: "coding_alex",
    authorAvatar: "",
    postTitle: "How to setup OAuth connections in Creatacial",
    text: "Subscribed! The tutorial was super clear. Can you cover YouTube API quotas in the next one?",
    createdAt: "2026-07-03T15:10:00Z",
    replies: []
  },
  {
    id: "c-4",
    platform: "INSTAGRAM",
    authorName: "Elena Rostova",
    authorUsername: "elena_creative",
    authorAvatar: "",
    postTitle: "Unlock the future of content creation with AI...",
    text: "Love the visuals on this post. What tool did you use for the card gradients?",
    createdAt: "2026-07-03T12:05:00Z",
    replies: []
  },
  {
    id: "c-5",
    platform: "YOUTUBE",
    authorName: "Amit Sharma",
    authorUsername: "amit_sharma_99",
    authorAvatar: "",
    postTitle: "Unlock the future of content creation with AI...",
    text: "Bhai, video schedule kaise karein? Dashboard me options nahi mil raha.",
    createdAt: "2026-07-03T11:40:00Z",
    replies: []
  }
];

const COMMON_AUTOCOMPLETE_PHRASES = [
  "Thanks for reaching out!",
  "Great question! Yes, we do support that.",
  "That is an excellent point, thanks for sharing.",
  "I will look into this for you right away.",
  "Thanks for the feedback! We are constantly improving.",
  "This is coming in the next update. Stay tuned!",
  "We appreciate the support! Let us know if you need anything else.",
  "You can find more details in our documentation.",
  "Thanks for subscribing! Glad you liked the content."
];

async function fetchInboxData(signal?: AbortSignal) {
  return gql<{ notifications: Notification[]; unreadNotificationCount: number; socialAccounts: any[] }>(
    `query GetInboxData {
      notifications(limit: 50) {
        id
        type
        title
        body
        read
        createdAt
      }
      unreadNotificationCount
      socialAccounts {
        id
      }
    }`,
    undefined,
    { signal }
  );
}

export default function InboxPage() {
  const [activeTab, setActiveTab] = useState<"notifications" | "comments">("comments");
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Social Inbox states
  const [comments, setComments] = useState<Comment[]>(MOCK_COMMENTS);
  const [selectedCommentId, setSelectedCommentId] = useState<string>("");
  const [replyText, setReplyText] = useState("");

  const loadNotifications = async (signal?: AbortSignal) => {
    try {
      const data = await fetchInboxData(signal);
      if (signal?.aborted) return;
      setNotifications(data.notifications);
      setUnreadCount(data.unreadNotificationCount);

      if (data.socialAccounts && data.socialAccounts.length > 0) {
        setComments([]);
        setSelectedCommentId("");
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        setError(err.message || "Failed to load notifications");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    async function init() {
      try {
        const data = await fetchInboxData(controller.signal);
        if (controller.signal.aborted) return;
        setNotifications(data.notifications);
        setUnreadCount(data.unreadNotificationCount);
        if (data.socialAccounts && data.socialAccounts.length > 0) {
          setComments([]);
          setSelectedCommentId("");
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setError(err.message || "Failed to load notifications");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }
    void init();
    return () => controller.abort();
  }, []);

  const handleMarkRead = async (id: string) => {
    try {
      await gql(`
        mutation MarkRead($id: String!) {
          markNotificationRead(id: $id)
        }
      `, { id });
      loadNotifications();
    } catch (err) {
      console.error("Failed to mark notification read", err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await gql(`
        mutation MarkAllRead {
          markAllNotificationsRead
        }
      `);
      loadNotifications();
    } catch (err) {
      console.error("Failed to mark all notifications read", err);
    }
  };

  const handleSendReply = () => {
    if (!replyText.trim()) return;

    setComments(prev => prev.map(c => {
      if (c.id === selectedCommentId) {
        return {
          ...c,
          replies: [
            ...c.replies,
            {
              id: `r-${Date.now()}`,
              authorName: "Demo Creator",
              authorUsername: "demo_creator",
              text: replyText,
              createdAt: new Date().toISOString()
            }
          ]
        };
      }
      return c;
    }));
    setReplyText("");
  };

  const formatDate = (isoStr: string) => {
    try {
      const date = new Date(isoStr);
      return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) + " " + date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "recently";
    }
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case "THREADS": return <ThreadsIcon size={14} />;
      case "LINKEDIN": return <LinkedInIcon size={14} />;
      case "YOUTUBE": return <YoutubeIcon size={14} />;
      case "INSTAGRAM": return <InstagramIcon size={14} />;
      case "FACEBOOK": return <FacebookIcon size={14} />;
      default: return null;
    }
  };

  const getSuggestedReplies = (comment: Comment): string[] => {
    switch (comment.id) {
      case "c-1":
        return [
          "Thanks! Yes, you can upload and schedule MP4 videos directly from the Composer.",
          "Absolutely, MP4 and WebM video scheduling is fully supported.",
          "I will look into the specific video dimensions for you!"
        ];
      case "c-2":
        return [
          "Thanks David! So glad to hear Creatacial is saving your team time.",
          "That's awesome! Let us know if you have any feedback to save even more time.",
          "Love to hear it! What's your team's favorite feature so far?"
        ];
      case "c-3":
        return [
          "Thanks for subscribing! I will definitely cover API quotas in the next tutorial.",
          "Great suggestion, I'll add a video on quotas to the queue!",
          "Stay tuned, that tutorial is coming up next week!"
        ];
      case "c-4":
        return [
          "Thanks Elena! I used HSL-tailored css linear-gradients for those.",
          "I'll share the CSS gradient system codes in my next post!",
          "It's all vanilla CSS custom properties. Glad you like it!"
        ];
      case "c-5":
        return [
          "Haan Amit! Composer me account select karke video drag-drop karo, fir niche Schedule option use kar sakte ho.",
          "Bhai, dashboard me accounts section me pehle apna YouTube link kar lo. Uske baad schedule ho jayega.",
          "Shukriya comment ke liye! Hum YouTube video scheduling fully support karte hain."
        ];
      default:
        return [
          `Thanks for the feedback, @${comment.authorUsername}!`,
          "I really appreciate your comment.",
          "Let me get back to you on this shortly."
        ];
    }
  };

  const selectedComment = comments.find(c => c.id === selectedCommentId);

  const filteredAutocomplete = replyText.trim()
    ? COMMON_AUTOCOMPLETE_PHRASES.filter(phrase =>
        phrase.toLowerCase().includes(replyText.toLowerCase()) &&
        phrase.toLowerCase() !== replyText.toLowerCase()
      )
    : [];

  if (loading) {
    return (
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", minHeight: 400 }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 15 }}>Loading inbox...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="animate-fade-in" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>
            <InboxIcon size={24} /> Communications Hub
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
            Monitor post comments, conversations, and system notifications.
          </p>
        </div>
      </div>

      {/* Tabs Selector */}
      <div className="inbox-tabs" style={{ display: "flex", gap: 8, borderBottom: "1px solid var(--border)", paddingBottom: 12, marginBottom: 20 }}>
        <button
          onClick={() => setActiveTab("comments")}
          className={`btn ${activeTab === "comments" ? "btn-primary" : "btn-secondary"}`}
          style={{ fontSize: 13, padding: "8px 16px" }}
        >
          💬 Social Inbox ({comments.length})
        </button>
        <button
          onClick={() => setActiveTab("notifications")}
          className={`btn ${activeTab === "notifications" ? "btn-primary" : "btn-secondary"}`}
          style={{ fontSize: 13, padding: "8px 16px", display: "flex", alignItems: "center", gap: 6 }}
        >
          🔔 System Notifications
          {unreadCount > 0 && <span style={{ background: "var(--error)", color: "#fff", fontSize: 10, padding: "1px 6px", borderRadius: 10 }}>{unreadCount}</span>}
        </button>
      </div>

      {error && (
        <div style={{ padding: 14, borderRadius: "var(--radius-md)", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--error)", marginBottom: 24 }}>
          {error}
        </div>
      )}

      {/* Tab: System Notifications */}
      {activeTab === "notifications" && (
        <div className="card animate-fade-in-up">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h3 style={{ fontSize: 15, fontWeight: 600 }}>System Messages</h3>
            {unreadCount > 0 && (
              <button onClick={handleMarkAllRead} className="btn btn-ghost btn-sm" style={{ fontSize: 12 }}>
                Mark All Read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div style={{ padding: 48, textAlign: "center", color: "var(--text-muted)", fontSize: 14 }}>
              No notifications yet.
            </div>
          ) : (
            notifications.map((n, i) => (
              <div
                key={n.id}
                onClick={() => !n.read && handleMarkRead(n.id)}
                className={`animate-fade-in stagger-${Math.min(i + 1, 6)}`}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 14,
                  padding: "14px 10px",
                  borderBottom: i < notifications.length - 1 ? "1px solid var(--border)" : "none",
                  cursor: n.read ? "default" : "pointer",
                  borderRadius: "var(--radius-md)",
                  background: n.read ? "transparent" : "rgba(99,102,241,0.03)",
                  transition: "background var(--transition-fast)",
                }}
              >
                <div style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: n.read ? "var(--bg-elevated)" : "var(--gradient-primary)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 14,
                  color: n.read ? "var(--text-secondary)" : "#fff",
                  flexShrink: 0,
                }}>
                  🔔
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                    <span style={{ fontSize: 13, fontWeight: n.read ? 450 : 600, color: "var(--text-primary)" }}>{n.title}</span>
                    <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{formatDate(n.createdAt)}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                    <span className="badge" style={{
                      fontSize: 9,
                      padding: "1px 6px",
                      background: n.read ? "var(--bg-input)" : "rgba(99,102,241,0.1)",
                      color: n.read ? "var(--text-muted)" : "var(--primary-400)",
                    }}>{n.type}</span>
                    <span style={{ fontSize: 12, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {n.body || "No details provided."}
                    </span>
                  </div>
                </div>
                {!n.read && (
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--primary-500)", alignSelf: "center", flexShrink: 0 }} />
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: Social Inbox */}
      {activeTab === "comments" && (
        <div className="inbox-shell" style={{ display: "grid", gridTemplateColumns: "320px minmax(0, 1fr)", gap: 16, minHeight: 480, width: "100%" }}>
          {/* Comments List */}
          <div
            className={`card inbox-list ${selectedCommentId ? "inbox-mobile-hide" : ""}`}
            style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}
          >
            <h3 style={{ fontSize: 14, fontWeight: 650, padding: "4px 8px", marginBottom: 8, borderBottom: "1px solid var(--border)" }}>Active Comments</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, overflowY: "auto", flex: 1 }}>
              {comments.length === 0 ? (
                <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
                  No active comments. When your connected accounts receive comments, they will appear here.
                </div>
              ) : (
                comments.map((c) => {
                  const isSelected = c.id === selectedCommentId;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setSelectedCommentId(c.id)}
                      style={{
                        padding: 12,
                        borderRadius: "var(--radius-md)",
                        border: isSelected ? "1px solid var(--border-strong)" : "1px solid var(--border)",
                        background: isSelected ? "var(--bg-hover)" : "var(--bg-card)",
                        cursor: "pointer",
                        transition: "all var(--transition-fast)",
                        boxShadow: isSelected ? "var(--shadow-sm)" : "none",
                        transform: isSelected ? "translateY(-1px)" : "none"
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: 600 }}>{c.authorName}</span>
                        <span style={{ color: "var(--text-secondary)", display: "flex", alignItems: "center", background: "var(--bg-elevated)", padding: 4, borderRadius: "50%" }}>
                          {getPlatformIcon(c.platform)}
                        </span>
                      </div>
                      <p style={{ fontSize: 11, color: "var(--text-muted)", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap", marginBottom: 4 }}>
                        Post: {c.postTitle}
                      </p>
                      <p style={{ fontSize: 12, color: "var(--text-primary)", textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap" }}>
                        "{c.text}"
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Conversation Detail View */}
          <div
            className={`card inbox-detail ${!selectedCommentId ? "inbox-mobile-hide" : ""}`}
            style={{ display: "flex", flexDirection: "column", padding: 0, overflow: "hidden", minWidth: 0 }}
          >
            {selectedComment ? (
              <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 112px)", minHeight: 0 }} className="inbox-detail-container">
                {/* WhatsApp-style Header */}
                <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)", background: "var(--bg-elevated)" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {/* WhatsApp Back Button for Mobile */}
                      <button
                        type="button"
                        onClick={() => setSelectedCommentId("")}
                        className="inbox-mobile-back-btn btn btn-ghost btn-icon"
                        aria-label="Back to messages list"
                        style={{ padding: "4px 8px", fontSize: 16 }}
                      >
                        ←
                      </button>
                      <div style={{
                        width: 34,
                        height: 34,
                        borderRadius: "50%",
                        background: "var(--gradient-primary)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 13,
                        color: "#fff",
                        fontWeight: "bold",
                        flexShrink: 0
                      }}>
                        {selectedComment.authorName.charAt(0)}
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{selectedComment.authorName}</div>
                        <div style={{ fontSize: 11, color: "var(--text-muted)" }}>@{selectedComment.authorUsername} · {selectedComment.platform}</div>
                      </div>
                    </div>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-secondary)" }}>
                      {getPlatformIcon(selectedComment.platform)} {selectedComment.platform}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", padding: "6px 10px", background: "var(--bg-input)", borderRadius: 4, marginTop: 8 }}>
                    <strong>Original Post:</strong> "{selectedComment.postTitle}"
                  </div>
                </div>

                {/* Messages Body */}
                <div className="inbox-messages-body" style={{ flex: 1, padding: 16, overflowY: "auto", display: "flex", flexDirection: "column", gap: 16, minHeight: 240, minWidth: 0 }}>
                  {/* The Original Comment */}
                  <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                    <div style={{
                      width: 28, height: 28, borderRadius: "50%", background: "var(--bg-elevated)", border: "1px solid var(--border)",
                      display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "var(--text-secondary)", flexShrink: 0
                    }}>
                      👤
                    </div>
                    <div className="inbox-message-bubble" style={{ background: "var(--bg-hover)", padding: 12, borderRadius: "0 12px 12px 12px", maxWidth: "80%", border: "none" }}>
                      <p style={{ fontSize: 13, lineHeight: 1.5 }}>{selectedComment.text}</p>
                      <span style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 6, display: "block" }}>{formatDate(selectedComment.createdAt)}</span>
                    </div>
                  </div>

                  {/* Replies List */}
                  {selectedComment.replies.map((r) => {
                    const isUser = r.authorUsername === "demo_creator";
                    return (
                      <div key={r.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", justifyContent: isUser ? "flex-end" : "flex-start" }}>
                        {!isUser && (
                          <div style={{
                            width: 28, height: 28, borderRadius: "50%", background: "var(--bg-elevated)", border: "1px solid var(--border)",
                            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "var(--text-secondary)", flexShrink: 0
                          }}>
                            👤
                          </div>
                        )}
                        <div className="inbox-message-bubble" style={{
                          background: isUser ? "var(--text-primary)" : "var(--bg-hover)",
                          color: isUser ? "var(--bg-base)" : "var(--text-primary)",
                          padding: 12,
                          borderRadius: isUser ? "12px 0 12px 12px" : "0 12px 12px 12px",
                          maxWidth: "80%",
                          border: "none"
                        }}>
                          <p style={{ fontSize: 13, lineHeight: 1.5 }}>{r.text}</p>
                          <span style={{ fontSize: 10, color: isUser ? "rgba(255,255,255,0.65)" : "var(--text-muted)", marginTop: 6, display: "block" }}>
                            {formatDate(r.createdAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Suggested Replies */}
                <div style={{ padding: "12px 16px", borderTop: "1px solid var(--border)", background: "var(--bg-card)", display: "flex", flexDirection: "column", gap: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ color: "var(--violet-500)", display: "flex", alignItems: "center" }}><SparklesIcon size={12} /></span> AI Suggested Replies:
                  </span>
                  <div className="inbox-ai-suggestions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {getSuggestedReplies(selectedComment).map((suggestion, idx) => (
                      <button
                        key={idx}
                        onClick={() => setReplyText(suggestion)}
                        className="btn btn-secondary btn-sm"
                        style={{
                          fontSize: 12,
                          padding: "6px 14px",
                          background: "var(--bg-hover)",
                          border: "1px solid var(--border)",
                          borderRadius: "var(--radius-full)",
                          textAlign: "left",
                          cursor: "pointer",
                          transition: "all var(--transition-fast)",
                          color: "var(--text-primary)",
                          boxShadow: "0 1px 2px rgba(0,0,0,0.02)"
                        }}
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Autocomplete Suggestions as you type */}
                {filteredAutocomplete.length > 0 && (
                  <div style={{ padding: "8px 16px", background: "rgba(99,102,241,0.03)", borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 6 }}>
                    <span style={{ fontSize: 10, fontWeight: 600, color: "var(--primary-400)" }}>💡 Autocomplete Suggestion:</span>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {filteredAutocomplete.slice(0, 3).map((phrase, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setReplyText(phrase)}
                          className="btn btn-secondary btn-sm"
                          style={{
                            fontSize: 10,
                            padding: "4px 8px",
                            height: "auto",
                            textTransform: "none",
                            background: "var(--bg-input)",
                            border: "1px solid var(--border)"
                          }}
                        >
                          {phrase}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Reply Footer Input */}
                <div className="inbox-reply-footer dashed-zone" style={{ padding: 12, background: "var(--bg-elevated)", display: "flex", gap: 10, alignItems: "center" }}>
                  <input
                    type="text"
                    className="input"
                    placeholder={`Reply to @${selectedComment.authorUsername}...`}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    style={{
                      flex: 1,
                      height: 40,
                      padding: "0 14px",
                      background: "var(--bg-input)",
                      borderRadius: "var(--radius-sm)",
                      color: "var(--text-primary)",
                      fontSize: 13,
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSendReply();
                      }
                    }}
                  />
                  <button
                    onClick={handleSendReply}
                    disabled={!replyText.trim()}
                    className="btn btn-primary"
                    type="button"
                    style={{ padding: "0 20px", fontSize: 13, height: 40 }}
                  >
                    Reply
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-muted)", fontSize: 14 }}>
                Select a comment thread to view details and reply
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
