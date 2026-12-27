"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { ComposeIcon, ThreadsIcon, InstagramIcon, YoutubeIcon, LinkedInIcon, FacebookIcon, SparklesIcon, CalendarIcon, ImageIcon } from "@/components/icons";
import { gql } from "@/lib/graphql-client";
import ReactMarkdown from "react-markdown";

interface SocialAccount {
  id: string;
  platform: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  isActive: boolean;
}

const platformMeta: Record<string, { icon: any; maxLen: number; name: string; color: string }> = {
  THREADS: { name: "Threads", icon: <ThreadsIcon size={16} />, maxLen: 500, color: "#000" },
  INSTAGRAM: { name: "Instagram", icon: <InstagramIcon size={16} />, maxLen: 2200, color: "#E4405F" },
  LINKEDIN: { name: "LinkedIn", icon: <LinkedInIcon size={16} />, maxLen: 3000, color: "#0A66C2" },
  FACEBOOK: { name: "Facebook", icon: <FacebookIcon size={16} />, maxLen: 63206, color: "#1877F2" },
  YOUTUBE: { name: "YouTube", icon: <YoutubeIcon size={16} />, maxLen: 5000, color: "#FF0000" },
};

const MOCK_DEMO_ACCOUNTS: SocialAccount[] = [
  { id: "demo-threads", platform: "THREADS", username: "demo_creator", displayName: "Demo Threads", avatarUrl: "", isActive: true },
  { id: "demo-instagram", platform: "INSTAGRAM", username: "demo_creator", displayName: "Demo Instagram", avatarUrl: "", isActive: true },
  { id: "demo-youtube", platform: "YOUTUBE", username: "demo_creator", displayName: "Demo YouTube", avatarUrl: "", isActive: true },
];

export default function ComposePage() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
  const [content, setContent] = useState("");
  const [scheduling, setScheduling] = useState(false);
  const [scheduledDate, setScheduledDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [realAccounts, setRealAccounts] = useState<SocialAccount[]>([]);
  const [isSandbox, setIsSandbox] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isVideoUrl = (url: string) =>
    /\.(mp4|mov|webm|mkv|m4v)(\?.*)?$/i.test(url) || url.includes("video/upload") || url.includes("/video");

  // YouTube specific fields states
  const [videoTitle, setVideoTitle] = useState("");
  const [videoTags, setVideoTags] = useState("");
  const [youtubePrivacy, setYoutubePrivacy] = useState("public");
  const [youtubeCategory, setYoutubeCategory] = useState("28"); // Default to Science & Technology

  const isYouTubeSelected = accounts
    .filter((a) => selectedAccounts.includes(a.id))
    .some((a) => a.platform === "YOUTUBE");

  // Media Library modal states
  const [showMediaModal, setShowMediaModal] = useState(false);
  const [libraryAssets, setLibraryAssets] = useState<any[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);

  const fetchLibraryAssets = async () => {
    setLibraryLoading(true);
    try {
      const data = await gql<{ mediaAssets: any[] }>(`
        query GetMediaAssets {
          mediaAssets(limit: 50) {
            id
            fileName
            mimeType
            type
            size
            url
            thumbnailUrl
            createdAt
          }
        }
      `);
      setLibraryAssets(data.mediaAssets || []);
    } catch (err: any) {
      console.error("Failed to load library assets:", err);
    } finally {
      setLibraryLoading(false);
    }
  };

  const openMediaModal = () => {
    setShowMediaModal(true);
    void fetchLibraryAssets();
  };

  // AI Assistant states
  const [showAiHelper, setShowAiHelper] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiTone, setAiTone] = useState("Professional");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiError("");
    try {
      const selectedPlatform = accounts.find(a => selectedAccounts.includes(a.id))?.platform || "THREADS";
      const data = await gql<{ aiGenerateContent: string }>(`
        mutation GenerateContent($prompt: String!, $platform: String, $tone: String) {
          aiGenerateContent(prompt: $prompt, platform: $platform, tone: $tone)
        }
      `, { prompt: aiPrompt, platform: selectedPlatform, tone: aiTone });

      setContent(data.aiGenerateContent);
    } catch (err: any) {
      setAiError(err.message || "Failed to generate AI content");
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiSuggestHashtags = async () => {
    if (!content.trim()) {
      setAiError("Please write some content first so AI can suggest hashtags.");
      return;
    }
    setAiLoading(true);
    setAiError("");
    try {
      const selectedPlatform = accounts.find(a => selectedAccounts.includes(a.id))?.platform || "THREADS";
      const data = await gql<{ aiSuggestHashtags: string[] }>(`
        mutation SuggestHashtags($content: String!, $platform: String) {
          aiSuggestHashtags(content: $content, platform: $platform)
        }
      `, { content, platform: selectedPlatform });

      if (data.aiSuggestHashtags.length > 0) {
        const hashtags = data.aiSuggestHashtags.map(t => t.startsWith("#") ? t : `#${t}`).join(" ");
        setContent(prev => `${prev}\n\n${hashtags}`);
      }
    } catch (err: any) {
      setAiError(err.message || "Failed to suggest hashtags");
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiRewrite = async () => {
    if (!content.trim()) {
      setAiError("Please write some content first to rewrite.");
      return;
    }
    setAiLoading(true);
    setAiError("");
    try {
      const selectedPlatform = accounts.find(a => selectedAccounts.includes(a.id))?.platform || "THREADS";
      const promptText = `Rewrite the following post to make it sound ${aiTone.toLowerCase()}.${aiPrompt ? ` Additional request: ${aiPrompt}` : ""}\n\nOriginal content: ${content}`;
      const data = await gql<{ aiGenerateContent: string }>(`
        mutation GenerateContent($prompt: String!, $platform: String, $tone: String) {
          aiGenerateContent(prompt: $prompt, platform: $platform, tone: $tone)
        }
      `, { prompt: promptText, platform: selectedPlatform, tone: aiTone });

      setContent(data.aiGenerateContent);
    } catch (err: any) {
      setAiError(err.message || "Failed to rewrite content");
    } finally {
      setAiLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setUploading(true);
      setError("");
      setSuccess(false);

      const formData = new FormData();
      formData.append("file", file);

      try {
        const token = localStorage.getItem("session_token");
        const headers: Record<string, string> = {};
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const res = await fetch("/api/media/upload", {
          method: "POST",
          headers,
          body: formData,
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to upload file");
        }

        setMediaUrls((prev) => [...prev, data.url]);
      } catch (err: any) {
        setError(err.message || "Failed to upload file");
      } finally {
        setUploading(false);
      }
    }
    e.target.value = "";
  };

  useEffect(() => {
    async function loadInitialData() {
      try {
        const data = await gql<{ socialAccounts: SocialAccount[] }>(`
          query GetComposeAccounts {
            socialAccounts {
              id
              platform
              username
              displayName
              avatarUrl
              isActive
            }
          }
        `);
        setAccounts(data.socialAccounts);
        setRealAccounts(data.socialAccounts);
        
        let hasPreselected = false;

        // Check if we are editing or viewing an existing post
        if (typeof window !== "undefined") {
          const urlParams = new URLSearchParams(window.location.search);
          const editId = urlParams.get("edit");
          
          if (editId) {
            const postData = await gql<{ post: any }>(`
              query GetPost($id: String!) {
                post(id: $id) {
                  id
                  content
                  status
                  mediaIds
                  scheduledAt
                  platforms {
                    platform
                  }
                }
              }
            `, { id: editId });

            if (postData.post) {
              setContent(postData.post.content);
              if (postData.post.mediaIds) {
                setMediaUrls(postData.post.mediaIds);
              }
              if (postData.post.scheduledAt) {
                setScheduling(true);
                const d = new Date(postData.post.scheduledAt);
                const tzoffset = d.getTimezoneOffset() * 60000;
                const localISOTime = new Date(d.getTime() - tzoffset).toISOString().slice(0, 16);
                setScheduledDate(localISOTime);
              }
              // Pre-select the platforms used in the post
              const platforms = postData.post.platforms.map((p: any) => p.platform);
              const matchedAccounts = data.socialAccounts
                .filter((a) => platforms.includes(a.platform))
                .map((a) => a.id);
              
              if (matchedAccounts.length > 0) {
                setSelectedAccounts(matchedAccounts);
                hasPreselected = true;
              }
            }
          }
        }

        if (!hasPreselected && data.socialAccounts.length > 0 && data.socialAccounts[0]) {
          setSelectedAccounts([data.socialAccounts[0].id]);
        }
      } catch (err: any) {
        setError(err.message || "Failed to load accounts");
      } finally {
        setLoading(false);
      }
    }

    loadInitialData();
  }, []);

  const getMinMaxLen = () => {
    const selectedMeta = accounts
      .filter((a) => selectedAccounts.includes(a.id))
      .map((a) => platformMeta[a.platform]);
    return selectedMeta.length > 0 ? Math.min(...selectedMeta.map((m) => m?.maxLen ?? 280)) : 280;
  };

  const handlePublish = async (status: "PUBLISHED" | "DRAFT") => {
    if ((!content.trim() && mediaUrls.length === 0) || selectedAccounts.length === 0) return;
    setSubmitting(true);
    setError("");
    setSuccess(false);

    const isYouTubeSelected = accounts
      .filter((a) => selectedAccounts.includes(a.id))
      .some((a) => a.platform === "YOUTUBE");

    if (scheduling && !scheduledDate) {
      setError("Please select a scheduled date and time.");
      setSubmitting(false);
      return;
    }

    if (scheduling && scheduledDate) {
      const selectedTime = new Date(scheduledDate).getTime();
      if (selectedTime <= Date.now()) {
        setError("Scheduled time must be in the future.");
        setSubmitting(false);
        return;
      }
    }

    if (isYouTubeSelected) {
      const hasVideo = mediaUrls.some(isVideoUrl);
      if (!hasVideo) {
        setError("A video file is required for publishing to YouTube.");
        setSubmitting(false);
        return;
      }
      if (!videoTitle.trim()) {
        setError("A video title is required for YouTube publishing.");
        setSubmitting(false);
        return;
      }
    }

    // Sandbox mode previews locally without persisting dummy posts to the database
    if (isSandbox) {
      setSuccess(true);
      setContent("");
      setMediaUrls([]);
      setVideoTitle("");
      setVideoTags("");
      setScheduling(false);
      setScheduledDate("");
      setSubmitting(false);
      setTimeout(() => setSuccess(false), 5000);
      return;
    }

    try {
      const tagsArray = isYouTubeSelected
        ? videoTags.split(",").map((t) => t.trim()).filter((t) => t.length > 0)
        : [];
      
      const metadata = isYouTubeSelected ? {
        title: videoTitle || undefined,
        tags: tagsArray,
        privacyStatus: youtubePrivacy,
        categoryId: youtubeCategory,
      } : {};

      const input: Record<string, any> = {
        content,
        platformAccountIds: selectedAccounts,
        status: scheduling ? "SCHEDULED" : status,
        mediaUrls,
        title: isYouTubeSelected ? videoTitle : undefined,
        tags: tagsArray,
        metadataJson: isYouTubeSelected ? JSON.stringify(metadata) : undefined,
      };

      if (scheduling && scheduledDate) {
        input.scheduledAt = new Date(scheduledDate).toISOString();
      }

      await gql(`
        mutation CreatePost($input: CreatePostInput!) {
          createPost(input: $input) {
            id
            content
            status
          }
        }
      `, { input });

      setSuccess(true);
      setContent("");
      setMediaUrls([]);
      setVideoTitle("");
      setVideoTags("");
      setYoutubePrivacy("public");
      setYoutubeCategory("28");
      setScheduling(false);
      setScheduledDate("");
      setTimeout(() => setSuccess(false), 5000);
    } catch (err: any) {
      setError(err.message || "Failed to save post");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", minHeight: 400 }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 15 }}>Loading composer settings...</div>
      </div>
    );
  }

  const minMaxLen = getMinMaxLen();
  const isOverLimit = content.length > minMaxLen;

  return (
    <div>
      <div className="animate-fade-in compose-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>
            <ComposeIcon size={24} /> Compose
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
            Create and publish content across all your platforms.
          </p>
        </div>
        <div>
          <button
            onClick={() => {
              if (isSandbox) {
                setIsSandbox(false);
                setAccounts(realAccounts);
                setSelectedAccounts(realAccounts[0] ? [realAccounts[0].id] : []);
              } else {
                setIsSandbox(true);
                setAccounts(MOCK_DEMO_ACCOUNTS);
                setSelectedAccounts(["demo-threads"]);
              }
            }}
            className={`btn ${isSandbox ? "btn-primary" : "btn-secondary"}`}
            style={{ fontSize: 13, padding: "8px 14px" }}
          >
            {isSandbox ? "🔌 Exit Sandbox" : "🧪 Sandbox Mode"}
          </button>
        </div>
      </div>

      {isSandbox && (
        <div className="compose-sandbox-banner" style={{ padding: 14, borderRadius: "var(--radius-md)", background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.2)", color: "var(--primary-400)", marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 13 }}>💡 <strong>Sandbox Mode:</strong> You are previewing the Composer. Connect your social channels under Accounts to publish posts to live platforms.</span>
          <Link href="/dashboard/accounts" className="btn btn-primary" style={{ padding: "6px 12px", fontSize: 11, height: "auto", minHeight: "auto" }}>Connect Real Accounts</Link>
        </div>
      )}

      {error && (
        <div style={{ padding: 14, borderRadius: "var(--radius-md)", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--error)", marginBottom: 20 }}>
          {error}
        </div>
      )}

      {success && (
        <div style={{ padding: 14, borderRadius: "var(--radius-md)", background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)", color: "var(--success)", marginBottom: 20 }}>
          Post created successfully!
        </div>
      )}

      {accounts.length === 0 ? (
        <div className="card text-center" style={{ padding: 48 }}>
          <h3 style={{ fontSize: 18, fontWeight: 650, marginBottom: 12 }}>No Connected Accounts</h3>
          <p style={{ color: "var(--text-secondary)", fontSize: 14, marginBottom: 24, maxWidth: 450, marginInline: "auto" }}>
            You need to connect at least one social media channel to start drafting and scheduling your posts.
          </p>
          <div className="compose-actions-row" style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <Link href="/dashboard/accounts" className="btn btn-primary" style={{ display: "inline-flex" }}>
              Connect Accounts
            </Link>
            <button
              onClick={() => {
                setIsSandbox(true);
                setAccounts(MOCK_DEMO_ACCOUNTS);
                setSelectedAccounts(["demo-threads"]);
              }}
              className="btn btn-secondary"
              style={{ display: "inline-flex" }}
            >
              Try Sandbox Mode
            </button>
          </div>
        </div>
      ) : (
        <div className="compose-editor-grid">
          {/* Editor */}
          <div className="card animate-fade-in-up stagger-1">
            {/* Platform selector */}
            <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
              {accounts.map((acc) => {
                const meta = platformMeta[acc.platform] || { name: acc.platform, icon: null };
                const isSelected = selectedAccounts.includes(acc.id);
                return (
                  <button
                    key={acc.id}
                    onClick={() => {
                      setSelectedAccounts((prev) =>
                        prev.includes(acc.id) ? prev.filter((x) => x !== acc.id) : [...prev, acc.id]
                      );
                    }}
                    className={`btn btn-sm ${isSelected ? "btn-primary" : "btn-secondary"}`}
                    style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 6, maxWidth: "100%", whiteSpace: "normal", textAlign: "left", height: "auto" }}
                  >
                    <span style={{ color: meta.color }}>{meta.icon}</span>
                    <span>{meta.name} ({acc.username})</span>
                  </button>
                );
              })}
            </div>

            <textarea
              className="dashed-zone"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What's on your mind? Write your post here..."
              style={{
                width: "100%",
                minHeight: 200,
                padding: 16,
                background: "var(--bg-input)",
                boxShadow: "none",
                borderRadius: "var(--radius-md)",
                color: "var(--text-primary)",
                fontSize: 15,
                fontFamily: "var(--font-sans)",
                lineHeight: 1.6,
                resize: "vertical",
                outline: "none",
              }}
            />

            {/* Hidden media upload file input */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              style={{ display: "none" }}
              accept="image/*,video/*"
            />

            {/* Media previews in editor */}
            {(mediaUrls.length > 0 || uploading) && (
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12, marginBottom: 12 }}>
                {mediaUrls.map((url, idx) => {
                  const isVideo = url.endsWith(".mp4") || url.includes("video/upload") || url.includes("/video");
                  return (
                    <div key={idx} style={{ position: "relative", width: 80, height: 80, borderRadius: 6, border: "1px solid var(--border)", overflow: "hidden", background: "#000" }}>
                      {isVideo ? (
                        <video src={url} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <img src={url} alt="Attached media" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      )}
                      <button
                        type="button"
                        onClick={() => setMediaUrls((prev) => prev.filter((_, i) => i !== idx))}
                        style={{
                          position: "absolute",
                          top: 4,
                          right: 4,
                          background: "rgba(0,0,0,0.6)",
                          border: "none",
                          borderRadius: "50%",
                          width: 18,
                          height: 18,
                          color: "#fff",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 10,
                          fontWeight: "bold",
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
                {uploading && (
                  <div className="animate-fade-in" style={{
                    width: 80, height: 80, borderRadius: 6, border: "2px dashed var(--primary-500)", 
                    display: "flex", flexDirection: "column", gap: 6, alignItems: "center", justifyContent: "center",
                    background: "rgba(99,102,241,0.05)", color: "var(--primary-400)"
                  }}>
                    <div style={{
                      width: 18, height: 18, borderRadius: "50%",
                      border: "2px solid var(--primary-400)", borderTopColor: "transparent",
                    }} className="animate-spin" />
                    <span style={{ fontSize: 10, fontWeight: 700 }}>Uploading</span>
                  </div>
                )}
              </div>
            )}

            {/* AI Assistant helper panel */}
            {showAiHelper && (
              <div className="animate-fade-in dashed-zone" style={{
                marginTop: 12,
                marginBottom: 12,
                padding: 16,
                background: "var(--bg-elevated)",
                boxShadow: "none",
                borderRadius: "var(--radius-md)",
                display: "flex",
                flexDirection: "column",
                gap: 12
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 6 }}>
                    <SparklesIcon size={14} /> AI Assistant Co-pilot
                  </div>
                  <button
                    type="button"
                    aria-label="Close AI assistant"
                    onClick={() => setShowAiHelper(false)}
                    style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 12, padding: 6 }}
                  >
                    ✕ Close
                  </button>
                </div>

                {aiError && (
                  <div style={{ fontSize: 12, color: "var(--error)", background: "rgba(239,68,68,0.08)", padding: "8px 12px", borderRadius: 4 }}>
                    ⚠️ {aiError}
                  </div>
                )}

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 4 }}>Prompt / Instruction</label>
                    <input
                      type="text"
                      className="input dashed-zone"
                      style={{ fontSize: 13, height: 36 }}
                      placeholder="e.g. Write a thread about next-gen AI trends..."
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      disabled={aiLoading}
                    />
                  </div>
                  <div style={{ flex: "0 1 150px", minWidth: 120 }}>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 4 }}>Tone</label>
                    <select
                      className="input dashed-zone"
                      style={{ fontSize: 13, height: 36, padding: "0 8px", background: "var(--bg-input)", color: "var(--text-primary)", borderRadius: "var(--radius-sm)" }}
                      value={aiTone}
                      onChange={(e) => setAiTone(e.target.value)}
                      disabled={aiLoading}
                    >
                      <option value="Professional">Professional</option>
                      <option value="Casual">Casual</option>
                      <option value="Funny">Funny</option>
                      <option value="Bold">Bold</option>
                      <option value="Empathetic">Empathetic</option>
                      <option value="Hinglish">Hinglish</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" }}>
                  <button
                    type="button"
                    onClick={handleAiSuggestHashtags}
                    disabled={aiLoading || !content.trim()}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: 11, height: 32 }}
                  >
                    # Add Hashtags
                  </button>
                  <button
                    type="button"
                    onClick={handleAiRewrite}
                    disabled={aiLoading || !content.trim()}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: 11, height: 32 }}
                  >
                    ✍️ Rewrite Post
                  </button>
                  <button
                    type="button"
                    onClick={handleAiGenerate}
                    disabled={aiLoading || !aiPrompt.trim()}
                    className="btn btn-primary btn-sm"
                    style={{ fontSize: 11, height: 32 }}
                  >
                    {aiLoading ? "Generating..." : "✨ Generate New Post"}
                  </button>
                </div>
              </div>
            )}

            {/* YouTube Specific Settings */}
            {isYouTubeSelected && (
              <div className="animate-fade-in dashed-zone" style={{
                marginTop: 16,
                marginBottom: 16,
                padding: 20,
                background: "var(--bg-elevated)",
                boxShadow: "none",
                borderRadius: "var(--radius-md)",
                display: "flex",
                flexDirection: "column",
                gap: 16
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
                  <div style={{ color: "var(--text-secondary)", display: "flex", alignItems: "center" }}>
                    <YoutubeIcon size={18} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>YouTube Video Settings</span>
                </div>

                <div className="youtube-meta-grid">
                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 6 }}>
                      Video Title <span style={{ color: "var(--error)" }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="input dashed-zone"
                      style={{ fontSize: 13, height: 38 }}
                      placeholder="Enter YouTube video title..."
                      value={videoTitle}
                      onChange={(e) => setVideoTitle(e.target.value)}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 6 }}>
                      Tags / Keywords <span style={{ fontSize: 10, fontWeight: 400, color: "var(--text-muted)" }}>(comma-separated)</span>
                    </label>
                    <input
                      type="text"
                      className="input dashed-zone"
                      style={{ fontSize: 13, height: 38 }}
                      placeholder="e.g. tech, coding, nextjs"
                      value={videoTags}
                      onChange={(e) => setVideoTags(e.target.value)}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 6 }}>
                        Privacy Status
                      </label>
                      <select
                        className="input dashed-zone"
                        style={{ fontSize: 13, height: 38, padding: "0 8px", background: "var(--bg-input)", color: "var(--text-primary)", borderRadius: "var(--radius-sm)", width: "100%" }}
                        value={youtubePrivacy}
                        onChange={(e) => setYoutubePrivacy(e.target.value)}
                      >
                        <option value="public">Public</option>
                        <option value="unlisted">Unlisted</option>
                        <option value="private">Private</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", marginBottom: 6 }}>
                        Category
                      </label>
                      <select
                        className="input dashed-zone"
                        style={{ fontSize: 13, height: 38, padding: "0 8px", background: "var(--bg-input)", color: "var(--text-primary)", borderRadius: "var(--radius-sm)", width: "100%" }}
                        value={youtubeCategory}
                        onChange={(e) => setYoutubeCategory(e.target.value)}
                      >
                        <option value="28">Science & Technology</option>
                        <option value="22">People & Blogs</option>
                        <option value="27">Education</option>
                        <option value="24">Entertainment</option>
                        <option value="20">Gaming</option>
                        <option value="10">Music</option>
                        <option value="25">News & Politics</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="compose-editor-footer" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="btn btn-ghost btn-sm"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <ImageIcon size={16} /> {uploading ? "Uploading..." : "Upload Media"}
                </button>
                <button
                  type="button"
                  onClick={openMediaModal}
                  className="btn btn-ghost btn-sm"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  📁 Media Library
                </button>
                <button
                  type="button"
                  onClick={() => setShowAiHelper(!showAiHelper)}
                  className={`btn btn-sm ${showAiHelper ? "btn-primary" : "btn-ghost"}`}
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <SparklesIcon size={16} /> AI Assistant
                </button>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="font-mono-stat" style={{ fontSize: 12, color: isOverLimit ? "var(--error)" : "var(--text-muted)" }}>
                  {content.length}/{minMaxLen}
                </span>
                <button
                  className={`btn btn-sm ${scheduling ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => {
                    if (!scheduling && !scheduledDate) {
                      const d = new Date(Date.now() + 60000);
                      const tzoffset = d.getTimezoneOffset() * 60000;
                      const localISOTime = new Date(d.getTime() - tzoffset).toISOString().slice(0, 16);
                      setScheduledDate(localISOTime);
                    }
                    setScheduling(!scheduling);
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <CalendarIcon size={14} /> {scheduling ? "Scheduled" : "Schedule"}
                </button>
                <button
                  onClick={() => handlePublish(scheduling ? "DRAFT" : "PUBLISHED")}
                  disabled={submitting || uploading || (!content.trim() && mediaUrls.length === 0) || selectedAccounts.length === 0 || isOverLimit}
                  className="btn btn-primary btn-sm"
                >
                  {submitting ? "Processing..." : scheduling ? "Confirm Schedule" : "Publish Now"}
                </button>
              </div>
            </div>

            {/* Schedule picker */}
            {scheduling && (
              <div className="dashed-zone" style={{ marginTop: 16, padding: 16, background: "var(--bg-elevated)", borderRadius: "var(--radius-md)" }}>
                <label className="input-label" htmlFor="schedule-time" style={{ marginBottom: 8, display: "block" }}>Schedule for</label>
                <input
                  id="schedule-time"
                  type="datetime-local"
                  className="input"
                  style={{ maxWidth: 280 }}
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          {/* Preview */}
          <div className="card animate-fade-in-up stagger-2">
            <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 16 }}>Preview</h3>
            {selectedAccounts.length === 0 ? (
              <p style={{ fontSize: 13, color: "var(--text-muted)" }}>Select a platform account to preview</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {accounts
                  .filter((a) => selectedAccounts.includes(a.id))
                  .map((acc) => {
                    const meta = platformMeta[acc.platform];
                    return (
                      <div key={acc.id} className="glass-card" style={{ padding: 16 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                          <div style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            background: acc.avatarUrl ? `url(${acc.avatarUrl})` : "var(--gradient-primary)",
                            backgroundSize: "cover",
                            backgroundPosition: "center",
                          }} />
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600 }}>{acc.displayName || acc.username}</div>
                            <div style={{ fontSize: 11, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 4 }}>
                              <span style={{ color: meta?.color }}>{meta?.icon}</span> @{acc.username} · Just now
                            </div>
                          </div>
                        </div>
                        <div style={{ fontSize: 14, lineHeight: 1.6, color: content ? "var(--text-primary)" : "var(--text-muted)", whiteSpace: "pre-wrap" }}>
                          {content ? (
                            <ReactMarkdown
                              components={{
                                p: ({ children }) => <p style={{ margin: "4px 0" }}>{children}</p>,
                                strong: ({ children }) => <strong style={{ fontWeight: 700 }}>{children}</strong>,
                                ul: ({ children }) => <ul style={{ paddingLeft: 18, margin: "4px 0", listStyleType: "disc" }}>{children}</ul>,
                                ol: ({ children }) => <ol style={{ paddingLeft: 18, margin: "4px 0", listStyleType: "decimal" }}>{children}</ol>,
                                li: ({ children }) => <li style={{ margin: "2px 0" }}>{children}</li>,
                              }}
                            >
                              {content}
                            </ReactMarkdown>
                          ) : (
                            "Your post will appear here..."
                          )}
                        </div>

                        {/* Media rendering in preview */}
                        {mediaUrls.map((url, idx) => {
                          const isVideo = url.endsWith(".mp4") || url.includes("video/upload") || url.includes("/video");
                          return (
                            <div key={idx} style={{ marginTop: 10, borderRadius: 6, overflow: "hidden", border: "1px solid var(--border)", background: "#000" }}>
                              {isVideo ? (
                                <video src={url} controls style={{ width: "100%", display: "block" }} />
                              ) : (
                                <img src={url} alt="Preview" style={{ width: "100%", display: "block" }} />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {showMediaModal && (
        <div
          onClick={() => setShowMediaModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            padding: 16,
            background: "rgba(0,0,0,0.65)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="card"
            style={{
              width: "100%",
              maxWidth: 600,
              maxHeight: "85dvh",
              display: "flex",
              flexDirection: "column",
              padding: "clamp(16px, 3vw, 24px)",
              overflow: "hidden",
              boxShadow: "var(--shadow-lg)",
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: "var(--text-primary)" }}>📁 Select from Media Library</h3>
              <button
                type="button"
                aria-label="Close media library modal"
                onClick={() => setShowMediaModal(false)}
                style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: 18, padding: 6 }}
              >
                ✕
              </button>
            </div>

            {libraryLoading ? (
              <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", minHeight: 200 }}>
                <span style={{ color: "var(--text-secondary)" }}>Loading library assets...</span>
              </div>
            ) : libraryAssets.length === 0 ? (
              <div style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 200, padding: 24, textAlign: "center" }}>
                <p style={{ color: "var(--text-secondary)", marginBottom: 16 }}>No media library files found.</p>
                <button
                  onClick={() => {
                    setShowMediaModal(false);
                    fileInputRef.current?.click();
                  }}
                  className="btn btn-primary btn-sm"
                >
                  Upload New File
                </button>
              </div>
            ) : (
              <div style={{
                overflowY: "auto",
                flex: 1,
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))",
                gap: 12,
                paddingBottom: 8,
              }}>
                {libraryAssets.map((asset) => {
                  const isVideo = asset.type === "VIDEO" || asset.mimeType?.startsWith("video/");
                  return (
                    <button
                      type="button"
                      key={asset.id}
                      onClick={() => {
                        setMediaUrls((prev) => [...prev, asset.url]);
                        setShowMediaModal(false);
                      }}
                      className="card-interactive"
                      style={{
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border)",
                        overflow: "hidden",
                        cursor: "pointer",
                        position: "relative",
                        aspectRatio: "1/1",
                        background: "#000",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 0,
                      }}
                    >
                      {asset.thumbnailUrl ? (
                        <img src={asset.thumbnailUrl} alt={asset.fileName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : !isVideo && asset.url.startsWith("http") ? (
                        <img src={asset.url} alt={asset.fileName} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <span style={{ fontSize: 24 }}>{isVideo ? "🎬" : "🖼️"}</span>
                      )}
                      <div style={{
                        position: "absolute",
                        bottom: 0,
                        left: 0,
                        right: 0,
                        background: "rgba(0,0,0,0.75)",
                        color: "#fff",
                        fontSize: 10,
                        padding: "4px 6px",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}>
                        {asset.fileName}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
