"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { SearchIcon } from "@/components/icons";
import { Logo } from "@/components/logo";

export default function DocsPage() {
  const [activeSection, setActiveSection] = useState("getting-started");
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const sidebarCategories = [
    {
      title: "Getting Started",
      links: [
        { id: "getting-started", label: "Introduction & Concepts" },
        { id: "system-requirements", label: "System Requirements" },
        { id: "account-setup", label: "Account Setup" },
        { id: "connecting-accounts", label: "Connecting Platforms" },
        { id: "workspaces", label: "Workspaces & Billing" }
      ]
    },
    {
      title: "Core Features",
      links: [
        { id: "compose", label: "The Compose Editor" },
        { id: "approval-workflows", label: "Approval Workflows" },
        { id: "ai-assistant", label: "AI Copilot" },
      ]
    },
    {
      title: "Advanced AI",
      links: [
        { id: "ai-personas", label: "Custom AI Personas" },
      ]
    },
    {
      title: "Developer API",
      links: [
        { id: "api-endpoints", label: "REST Endpoints" },
        { id: "webhooks", label: "Webhooks" },
      ]
    },
    {
      title: "References",
      links: [
        { id: "media-guidelines", label: "Media Guidelines" },
        { id: "content-strategy", label: "Content Strategy Guide" },
      ]
    }
  ];

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    setIsSidebarOpen(false);
    const element = document.getElementById(id);
    if (element) {
      const y = element.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", background: "var(--bg-base)", color: "var(--text-primary)", fontFamily: "var(--font-sans)" }}>
      
      {/* Top Navbar */}
      <header style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(255,255,255,0.92)", backdropFilter: "blur(16px)", borderBottom: "1px solid var(--border)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 60, padding: "8px 16px", maxWidth: 1440, margin: "0 auto", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            <button
              type="button"
              className="docs-sidebar-toggle btn btn-ghost btn-icon"
              onClick={() => setIsSidebarOpen((open) => !open)}
              aria-label={isSidebarOpen ? "Close documentation menu" : "Open documentation menu"}
              aria-expanded={isSidebarOpen}
            >
              <span aria-hidden="true" className="hamburger-lines">
                <span />
                <span />
                <span />
              </span>
            </button>
            <Link href="/" style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: "clamp(16px, 3vw, 22px)", color: "var(--text-primary)", textDecoration: "none", letterSpacing: "-0.02em", whiteSpace: "nowrap" }}>
              <Logo size={28} />
              Creatacial Docs
            </Link>
          </div>
          
          <div ref={searchRef} style={{ flex: 1, maxWidth: 380, margin: "0 16px" }} className="md-block">
            <div style={{ position: "relative" }}>
              <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)", pointerEvents: "none" }}>
                <SearchIcon size={14} />
              </span>
              <input 
                type="text" 
                placeholder="Search the manual..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                style={{ width: "100%", height: 36, paddingLeft: 36, fontSize: 13, background: "var(--bg-hover)", border: "1px solid var(--border)", borderRadius: "var(--radius-md)", color: "var(--text-primary)", outline: "none", transition: "all 0.2s" }}
              />
              
              {isSearchFocused && searchQuery && (
                <div style={{
                  position: "absolute",
                  top: "calc(100% + 8px)",
                  left: 0,
                  right: 0,
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  boxShadow: "var(--shadow-lg)",
                  zIndex: 100,
                  maxHeight: 400,
                  overflowY: "auto",
                  padding: 8
                }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", padding: "4px 8px 8px" }}>Sections</div>
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                    {sidebarCategories.flatMap(c => c.links)
                      .filter(link => link.label.toLowerCase().includes(searchQuery.toLowerCase()))
                      .map((link) => (
                        <li key={link.id}>
                          <button 
                            onClick={() => {
                              scrollToSection(link.id);
                              setSearchQuery("");
                              setIsSearchFocused(false);
                            }}
                            style={{ 
                              display: "block", padding: "8px 12px", 
                              width: "100%", background: "transparent", border: "none", 
                              color: "var(--text-primary)", fontSize: 13, cursor: "pointer", 
                              textAlign: "left", borderRadius: "var(--radius-sm)" 
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-hover)"}
                            onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                          >
                            {link.label}
                          </button>
                        </li>
                      ))}
                    {sidebarCategories.flatMap(c => c.links).filter(link => link.label.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 && (
                      <div style={{ padding: "12px 8px", fontSize: 13, color: "var(--text-muted)", textAlign: "center" }}>No results found for "{searchQuery}"</div>
                    )}
                  </ul>
                </div>
              )}
            </div>
          </div>
          
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
            <Link href="/dashboard" style={{ fontSize: 13, color: "var(--text-secondary)", textDecoration: "none" }}>Dashboard</Link>
            <Link href="/register" style={{ fontSize: 13, background: "var(--text-primary)", color: "var(--bg-base)", padding: "6px 12px", borderRadius: "var(--radius-md)", fontWeight: 500, textDecoration: "none", whiteSpace: "nowrap" }}>Sign up</Link>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div style={{ display: "flex", flex: 1, maxWidth: 1440, margin: "0 auto", width: "100%", position: "relative" }}>
        {isSidebarOpen && (
          <button
            type="button"
            className="docs-sidebar-backdrop"
            aria-label="Close documentation menu"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* Left Sidebar */}
        <aside className={`docs-sidebar ${isSidebarOpen ? "docs-sidebar-open" : ""}`}>
          <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
            {sidebarCategories.map((category) => (
              <div key={category.title}>
                <h4 style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-primary)", marginBottom: 14 }}>{category.title}</h4>
                <ul style={{ display: "flex", flexDirection: "column", gap: 10, listStyle: "none", padding: 0, margin: 0 }}>
                  {category.links.map((link) => (
                    <li key={link.id}>
                      <button
                        type="button"
                        onClick={() => scrollToSection(link.id)}
                        style={{
                          background: "none",
                          border: "none",
                          padding: 0,
                          textAlign: "left",
                          fontSize: 14,
                          color: activeSection === link.id ? "var(--text-primary)" : "var(--text-secondary)",
                          fontWeight: activeSection === link.id ? 600 : 400,
                          cursor: "pointer",
                          transition: "color 0.2s",
                        }}
                      >
                        {link.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </aside>

        {/* Content Area */}
        <main className="docs-main">
          
          <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 32, textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 600 }}>
            The Complete Creatacial Manual (v2.4)
          </div>

          {/* GETTING STARTED */}
          <div id="getting-started" style={{ marginBottom: 80 }}>
            <h1 style={{ fontSize: 36, fontWeight: 800, letterSpacing: "-0.02em", marginBottom: 20 }}>Introduction & Core Concepts</h1>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              Creatacial is an enterprise-grade social media orchestration platform. It is built to solve the fragmentation of modern digital marketing by unifying content creation, scheduling, team approvals, and deep analytics into a single, high-performance web application.
            </p>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 32 }}>
              Our core philosophy is <strong>"Write Once, Optimize Everywhere"</strong>. We believe that marketers spend too much time formatting the same post for five different platforms. Creatacial's proprietary engine handles the transcoding, character limit adjustments, and media resizing automatically.
            </p>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />

          <div id="system-requirements" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>System Requirements</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              To ensure the dashboard operates at peak performance—especially when utilizing the AI Copilot and rendering heavy media previews—please ensure your system meets the following requirements.
            </p>
            <ul style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, paddingLeft: 24, marginBottom: 24 }}>
              <li><strong>Supported Browsers:</strong> Google Chrome (v90+), Mozilla Firefox (v88+), Safari (v14+), Microsoft Edge (v90+).</li>
              <li><strong>Network:</strong> A broadband connection (min 5 Mbps down/up) is required for seamless media uploads.</li>
              <li><strong>Hardware:</strong> Minimum 4GB RAM is recommended for smooth rendering of the Content Calendar when displaying 100+ scheduled posts.</li>
            </ul>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />

          <div id="account-setup" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>Account Setup & Team Roles</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              The foundation of your workspace relies on proper role configuration. Creatacial employs a strict Role-Based Access Control (RBAC) system.
            </p>

            <h3 style={{ fontSize: 18, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>Defining Roles</h3>
            <div style={{ overflowX: "auto", marginBottom: 24 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, textAlign: "left", minWidth: 420 }}>
                <thead>
                  <tr style={{ borderBottom: "2px solid var(--sidebar-border)" }}>
                    <th style={{ padding: "12px 8px", fontWeight: 600 }}>Role</th>
                    <th style={{ padding: "12px 8px", fontWeight: 600 }}>Capabilities</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: "1px solid var(--sidebar-border)" }}>
                    <td style={{ padding: "12px 8px", fontWeight: 600 }}>Owner</td>
                    <td style={{ padding: "12px 8px", color: "var(--text-secondary)", lineHeight: 1.6 }}>Absolute control. Can delete workspaces, manage billing, and transfer ownership.</td>
                  </tr>
                  <tr style={{ borderBottom: "1px solid var(--sidebar-border)" }}>
                    <td style={{ padding: "12px 8px", fontWeight: 600 }}>Admin</td>
                    <td style={{ padding: "12px 8px", color: "var(--text-secondary)", lineHeight: 1.6 }}>Can invite/remove members, connect/disconnect social profiles, and publish without approval.</td>
                  </tr>
                  <tr style={{ borderBottom: "1px solid var(--sidebar-border)" }}>
                    <td style={{ padding: "12px 8px", fontWeight: 600 }}>Editor</td>
                    <td style={{ padding: "12px 8px", color: "var(--text-secondary)", lineHeight: 1.6 }}>Can draft posts, schedule content, and view analytics. Cannot connect new social accounts.</td>
                  </tr>
                  <tr style={{ borderBottom: "1px solid var(--sidebar-border)" }}>
                    <td style={{ padding: "12px 8px", fontWeight: 600 }}>Contributor</td>
                    <td style={{ padding: "12px 8px", color: "var(--text-secondary)", lineHeight: 1.6 }}>Can only draft posts. All content must go through the Approval Workflow before scheduling.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />

          <div id="connecting-accounts" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>Connecting Platforms</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              Creatacial integrates directly with the official APIs of major social networks. Due to strict API guidelines enforced by Meta, Threads, and LinkedIn, there are specific prerequisites for connecting accounts.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              <div style={{ background: "var(--bg-hover)", padding: 24, borderRadius: "var(--radius-lg)", border: "1px solid var(--border)" }}>
                <h4 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Instagram Deep Dive</h4>
                <p style={{ fontSize: 15, color: "var(--text-secondary)", lineHeight: 1.7, margin: 0 }}>
                  Standard personal Instagram accounts do not have API access for automated publishing. You <strong>must</strong> convert your account to a Professional or Creator account via the Instagram mobile app. Furthermore, Meta requires that this Professional account be explicitly linked to a Facebook Page that you administer. If you encounter the "Page not found" error during OAuth, verify this link in your Facebook Business Manager.
                </p>
              </div>
              <div style={{ background: "var(--bg-hover)", padding: 24, borderRadius: "var(--radius-lg)", border: "1px solid var(--border)" }}>
                <h4 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Threads Rate Limits</h4>
                <p style={{ fontSize: 15, color: "var(--text-secondary)", lineHeight: 1.7, margin: 0 }}>
                  Creatacial utilizes the Threads API. Threads accounts are limited to 250 posts per 24-hour period. If you schedule more than 250 posts across a single day, the 251st post will fail with a `429 Too Many Requests` error.
                </p>
              </div>
            </div>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />

          <div id="workspaces" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>Workspaces & Billing</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              Agencies managing multiple clients should utilize our Multi-Workspace architecture.
            </p>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              A single Creatacial user account can belong to unlimited Workspaces. Each Workspace acts as an isolated silo with its own Team Members, Social Accounts, Content Calendar, and Billing Profile. You can quickly toggle between Workspaces using the dropdown menu in the top-left of your dashboard.
            </p>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              <strong>Billing Rollup:</strong> Pro and Enterprise users can opt to merge billing across multiple workspaces into a single consolidated invoice via the Settings panel.
            </p>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />

          <div id="compose" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>The Compose Editor</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              The Compose module is a highly optimized, distraction-free environment.
            </p>
            
            <h3 style={{ fontSize: 18, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>Thread Support</h3>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 16 }}>
              For platforms like Threads and LinkedIn, long-form content is highly effective. If your text exceeds the platform's character limit, Creatacial will automatically prompt you to split the post into a Thread or a Carousel (LinkedIn). Clicking the "+" icon at the bottom of the composer allows you to manually add threaded segments.
            </p>

            <h3 style={{ fontSize: 18, fontWeight: 600, marginTop: 32, marginBottom: 12 }}>First Comment & Tags</h3>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 16 }}>
              To keep your captions clean, you can utilize the "First Comment" feature. When scheduling, toggle the "Add First Comment" switch. This allows you to place up to 30 hashtags in a comment that will automatically be published exactly 5 seconds after the main post goes live.
            </p>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />

          <div id="approval-workflows" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>Approval Workflows</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              For enterprise teams, maintaining brand voice is critical. If a user with the <em>Contributor</em> role attempts to schedule a post, the button will instead say <strong>Submit for Review</strong>.
            </p>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              The post will enter the "Pending" tab on the Content Calendar. Admins and Editors will receive an email notification. They can click into the pending post, leave internal comments for the Contributor, make edits directly, and then click <strong>Approve & Schedule</strong>.
            </p>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />

          <div id="ai-assistant" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>AI Copilot</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              The AI Copilot is fundamentally different from a standard ChatGPT window. It is context-injected. Every time you open the AI tab, Creatacial sends a hidden payload containing your last 30 days of analytics, your top 3 best-performing posts, and your account identity to the LLM.
            </p>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              This means when you ask "What should I post today?", the AI doesn't give generic advice. It will analyze your data and might say, <em>"Your recent post about SaaS metrics got 400% more engagement than usual. Let's write a follow-up thread expanding on that topic."</em>
            </p>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />
          
          <div id="ai-personas" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>Custom AI Personas</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              In Settings &gt; AI Configuration, you can define "Personas". A Persona is a strict set of rules that governs the AI's output tone, formatting, and vocabulary. 
            </p>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              <strong>Example Persona definition:</strong><br />
              <code style={{ display: "block", padding: 16, background: "var(--bg-hover)", border: "1px solid var(--border)", borderRadius: 8, marginTop: 12, lineHeight: 1.5, fontFamily: "var(--font-mono)", fontSize: 13 }}>
                You are a highly technical CTO. Your tone is dry, analytical, and authoritative. Never use emojis. Use short, punchy sentences. Always cite statistics if possible. Focus heavily on ROI and infrastructure optimization.
              </code>
            </p>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />

          <div id="api-endpoints" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>Developer API: REST Endpoints</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              Creatacial provides a robust REST API for developers who want to integrate scheduling into their own CMS, CRM, or custom applications.
            </p>
            
            <h3 style={{ fontSize: 18, fontWeight: 600, marginTop: 32, marginBottom: 16 }}>Create a Post</h3>
            <div style={{ background: "#0a0a0a", color: "#f4f4f5", borderRadius: "var(--radius-lg)", border: "1px solid var(--border)", overflow: "hidden" }}>
              <div style={{ padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.12)", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <span style={{ fontSize: 11, fontWeight: 700, padding: "2px 6px", background: "rgba(16, 185, 129, 0.15)", color: "#10b981", borderRadius: 4 }}>POST</span>
                <span style={{ fontSize: 13, fontFamily: "var(--font-mono)", color: "#e4e4e7", wordBreak: "break-all" }}>https://api.creatacial.com/v1/posts</span>
              </div>
              <pre style={{ margin: 0, padding: 20, fontSize: 13, color: "#e5e5e5", overflowX: "auto" }}>
<code>{`{
  "content": "Excited to announce our new API integration! 🚀",
  "platforms": ["THREADS", "LINKEDIN"],
  "scheduled_at": "2026-08-15T14:30:00Z",
  "media_urls": [
    "https://example.com/images/launch.png"
  ],
  "first_comment": "Read the full docs here: example.com/docs"
}`}</code>
              </pre>
            </div>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />
          
          <div id="webhooks" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>Developer API: Webhooks</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              Instead of polling our API to check if a scheduled post went live successfully, you can configure Webhooks in Settings &gt; Developer.
            </p>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              When an event occurs (e.g., `post.published` or `post.failed`), we will send a POST request with a JSON payload to your specified endpoint URL. Ensure your endpoint responds with a `200 OK` within 5 seconds, otherwise, our system will retry the webhook up to 3 times using exponential backoff.
            </p>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />

          <div id="media-guidelines" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>Strict Media Guidelines</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              Uploading incorrect media formats is the #1 cause of publishing failures. Our servers attempt to transcode media automatically, but adhering to these hard limits guarantees instant processing.
            </p>
            
            <div style={{ overflowX: "auto", marginBottom: 24 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, textAlign: "left", minWidth: 480 }}>
                <thead>
                  <tr style={{ borderBottom: "2px solid var(--sidebar-border)" }}>
                    <th style={{ padding: "12px 8px", fontWeight: 600 }}>Platform</th>
                    <th style={{ padding: "12px 8px", fontWeight: 600 }}>Images</th>
                    <th style={{ padding: "12px 8px", fontWeight: 600 }}>Videos</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: "1px solid var(--sidebar-border)" }}>
                    <td style={{ padding: "12px 8px", fontWeight: 600 }}>Threads</td>
                    <td style={{ padding: "12px 8px", color: "var(--text-secondary)", lineHeight: 1.6 }}>Up to 10 images per post. JPG/PNG. Max 8MB each.</td>
                    <td style={{ padding: "12px 8px", color: "var(--text-secondary)", lineHeight: 1.6 }}>1 video per post. MP4/MOV. Max 5 minutes.</td>
                  </tr>
                  <tr style={{ borderBottom: "1px solid var(--sidebar-border)" }}>
                    <td style={{ padding: "12px 8px", fontWeight: 600 }}>LinkedIn</td>
                    <td style={{ padding: "12px 8px", color: "var(--text-secondary)", lineHeight: 1.6 }}>Up to 9 images per post. Max 5MB each.</td>
                    <td style={{ padding: "12px 8px", color: "var(--text-secondary)", lineHeight: 1.6 }}>1 video per post. MP4. Max 200MB. Max 10 minutes.</td>
                  </tr>
                  <tr style={{ borderBottom: "1px solid var(--sidebar-border)" }}>
                    <td style={{ padding: "12px 8px", fontWeight: 600 }}>Instagram</td>
                    <td style={{ padding: "12px 8px", color: "var(--text-secondary)", lineHeight: 1.6 }}>Must be EXACTLY 1:1, 4:5, or 16:9 aspect ratio. Max 8MB.</td>
                    <td style={{ padding: "12px 8px", color: "var(--text-secondary)", lineHeight: 1.6 }}>Reels must be 9:16 aspect ratio. Max 1GB. Max 60 seconds.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <hr style={{ border: 0, borderTop: "1px solid var(--sidebar-border)", margin: "48px 0" }} />

          <div id="content-strategy" style={{ marginBottom: 80 }}>
            <h2 style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.01em", marginBottom: 20 }}>Content Strategy Guide</h2>
            <p style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 24 }}>
              Technology only takes you so far. Great tools require great strategy. Based on millions of data points analyzed by our engine, here are the universally accepted best practices for 2026.
            </p>
            <ul style={{ fontSize: 16, color: "var(--text-secondary)", lineHeight: 1.8, paddingLeft: 24, marginBottom: 24 }}>
              <li><strong>The 80/20 Rule:</strong> 80% of your content should educate, entertain, or inspire. Only 20% should be a direct promotion or sales pitch.</li>
              <li><strong>Native Video Dominates:</strong> Posting a YouTube link on LinkedIn heavily suppresses reach. You must upload the raw `.mp4` file directly through the Compose editor to maximize impressions.</li>
              <li><strong>Golden Hours:</strong> The highest engagement times universally are Tuesday through Thursday, between 9:00 AM and 11:30 AM local time.</li>
              <li><strong>Hook Structure:</strong> The first line of your post is responsible for 90% of the engagement. It must stop the scroll. Ask a bold question or state a controversial but defensible opinion.</li>
            </ul>
          </div>
          
        </main>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        .md-block { display: block; }
        @media (max-width: 768px) {
          .md-block { display: none !important; }
        }
      `}} />
    </div>
  );
}
