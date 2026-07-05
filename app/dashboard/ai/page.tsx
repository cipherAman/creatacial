"use client";

import { useState, useEffect } from "react";
import { SparklesIcon, TrashIcon } from "@/components/icons";
import { gql } from "@/lib/graphql-client";
import ReactMarkdown from "react-markdown";



interface ChatMessage {
  id: string;
  role: string;
  content: string;
  isError?: boolean;
  animate?: boolean;
}

interface ChatPreview {
  id: string;
  title: string;
}

let tempIdCounter = 0;
function getTempId(prefix: string): string {
  return `${prefix}-${++tempIdCounter}`;
}

export default function AiPage() {
  const [chatId, setChatId] = useState<string | null>(null);
  const [chats, setChats] = useState<ChatPreview[]>([]);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "Hey! I'm your AI content assistant. I can help you generate posts, suggest hashtags, analyze sentiment, optimize content for engagement, and more. What would you like to create?"
    }
  ]);
  const [userName, setUserName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchingChats, setFetchingChats] = useState(true);
  const [isChatListOpen, setIsChatListOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  // Load chat history & lists
  useEffect(() => {
    async function loadChats() {
      try {
        const data = await gql<{ aiChats: ChatPreview[], aiSuggestions: string[], me: { name: string } }>(`
          query GetAiData {
            aiChats {
              id
              title
            }
            aiSuggestions
            me {
              name
            }
          }
        `);
        setChats(data.aiChats);
        setSuggestions(data.aiSuggestions || []);
        
        const fetchedName = data.me?.name?.split(" ")[0] || "there";
        setUserName(fetchedName);

        if (data.aiChats.length > 0 && data.aiChats[0]) {
          setChatId(data.aiChats[0].id);
        } else {
          setMessages([
            {
              id: "welcome",
              role: "assistant",
              content: `Hey ${fetchedName}! I'm your AI content assistant. I can help you generate posts, suggest hashtags, analyze sentiment, optimize content for engagement, and more. What would you like to create?`
            }
          ]);
        }
      } catch (err) {
        console.error("Failed to load chat history", err);
      } finally {
        setFetchingChats(false);
      }
    }
    loadChats();
  }, []);

  // Fetch messages when active chatId changes
  useEffect(() => {
    if (!chatId) {
      return;
    }

    async function loadMessages() {
      try {
        const data = await gql<{ aiChatMessages: ChatMessage[] }>(`
          query GetChatMessages($chatId: String!) {
            aiChatMessages(chatId: $chatId) {
              id
              role
              content
            }
          }
        `, { chatId });
        setMessages(data.aiChatMessages);
      } catch (err) {
        console.error("Failed to load messages", err);
      }
    }
    loadMessages();
  }, [chatId]);

  // Auto-scroll to bottom when messages or loading state changes
  useEffect(() => {
    const panel = document.querySelector('.ai-chat-panel');
    if (panel) {
      panel.scrollTop = panel.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async (text?: string) => {
    const input = text || message;
    if (!input.trim()) return;

    // Optimistically add user message
    const tempUserMsg: ChatMessage = {
      id: getTempId("temp-u"),
      role: "user",
      content: input,
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setMessage("");
    setLoading(true);

    try {
      const data = await gql<{ aiChat: { chatId: string; response: string } }>(`
        mutation SendAiMessage($message: String!, $chatId: String) {
          aiChat(message: $message, chatId: $chatId) {
            chatId
            response
          }
        }
      `, { message: input, chatId: chatId || undefined });

      const assistantMsg: ChatMessage = {
        id: getTempId("temp-a"),
        role: "assistant",
        content: data.aiChat.response,
        animate: true,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (!chatId) {
        setChatId(data.aiChat.chatId);
      }

      // Always refresh chat list to pick up new/updated chats
      const listData = await gql<{ aiChats: ChatPreview[] }>(`
        query GetAiChats {
          aiChats {
            id
            title
          }
        }
      `);
      setChats(listData.aiChats);
    } catch (err: any) {
      console.error("Failed to get AI completion", err);
      const errMsg = err?.message || "Sorry, I encountered an issue generating a response. Please check your OpenAI API key.";
      setMessages((prev) => [
        ...prev,
        {
          id: getTempId("temp-err"),
          role: "assistant",
          content: errMsg,
          isError: true
        }
      ]);
      // Refresh sidebar in case the chat was partially created on the server
      try {
        const listData = await gql<{ aiChats: ChatPreview[] }>(`
          query GetAiChats { aiChats { id title } }
        `);
        setChats(listData.aiChats);
      } catch { /* ignore */ }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteChat = async (deleteChatId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    try {
      await gql<{ deleteAiChat: boolean }>(`
        mutation DeleteAiChat($chatId: String!) {
          deleteAiChat(chatId: $chatId)
        }
      `, { chatId: deleteChatId });

      const remaining = chats.filter((c) => c.id !== deleteChatId);
      setChats(remaining);

      if (chatId === deleteChatId) {
        if (remaining.length > 0 && remaining[0]) {
          setChatId(remaining[0].id);
        } else {
          setChatId(null);
          setMessages([
            {
              id: "welcome",
              role: "assistant",
              content: `Hey ${userName || "there"}! I'm your AI content assistant. I can help you generate posts, suggest hashtags, analyze sentiment, optimize content for engagement, and more. What would you like to create?`
            }
          ]);
        }
      }
    } catch (err: any) {
      console.error("Failed to delete chat", err);
    }
  };

  const handleNewChat = () => {
    setChatId(null);
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content: `Hey ${userName || "there"}! I'm your AI content assistant. I can help you generate posts, suggest hashtags, analyze sentiment, optimize content for engagement, and more. What would you like to create?`
      }
    ]);
    setIsChatListOpen(false);
  };

  return (
    <div className="ai-shell" style={{ height: "calc(100vh - 128px)" }}>
      {isChatListOpen && <button type="button" className="ai-sidebar-backdrop" aria-label="Close chat history" onClick={() => setIsChatListOpen(false)} />}

      {/* Sidebar - Chat List */}
      <div className={`card ai-sidebar ${isChatListOpen ? "ai-sidebar-open" : ""}`} style={{ display: "flex", flexDirection: "column", padding: 14, overflowY: "auto", height: "100%", minHeight: 0 }}>
        <button
          onClick={handleNewChat}
          className="btn btn-primary btn-sm"
          style={{ width: "100%", marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
        >
          <PlusIcon size={14} /> New Chat
        </button>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>History</div>
          {fetchingChats ? (
            <div style={{ fontSize: 12, color: "var(--text-muted)", padding: 8 }}>Loading...</div>
          ) : chats.length === 0 ? (
            <div style={{ fontSize: 12, color: "var(--text-muted)", padding: 8 }}>No chats yet.</div>
          ) : (
            chats.map((c) => (
              <div
                key={c.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  borderRadius: "var(--radius-sm)",
                  background: chatId === c.id ? "var(--bg-hover)" : "transparent",
                  paddingRight: 6,
                  width: "100%",
                }}
              >
                <button
                  onClick={() => {
                    setChatId(c.id);
                    setIsChatListOpen(false);
                  }}
                  style={{
                    textAlign: "left",
                    padding: "8px 10px",
                    color: chatId === c.id ? "var(--text-primary)" : "var(--text-secondary)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontSize: 12,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  💬 {c.title}
                </button>
                <button
                  type="button"
                  onClick={(e) => handleDeleteChat(c.id, e)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--text-muted)",
                    opacity: 0.6,
                    padding: 4,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 4,
                    flexShrink: 0,
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = "var(--error)")}
                  onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-muted)")}
                  title="Delete chat"
                >
                  <TrashIcon size={12} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main chat area */}
      <div className="ai-main" style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", minWidth: 0, minHeight: 0 }}>
        <div className="animate-fade-in ai-header" style={{ marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
            <button
              type="button"
              className="mobile-menu-button ai-chat-toggle btn btn-ghost btn-icon"
              onClick={() => setIsChatListOpen((open) => !open)}
              aria-label={isChatListOpen ? "Hide chat history" : "Show chat history"}
              aria-expanded={isChatListOpen}
            >
              <span aria-hidden="true" className="hamburger-lines">
                <span />
                <span />
                <span />
              </span>
            </button>
            <h1 style={{ fontSize: 24, fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>
              <SparklesIcon size={24} /> AI Assistant
            </h1>
          </div>
          <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
            Your creative co-pilot for social media content.
          </p>
        </div>

        {/* Chat messages */}
        <div className="card ai-chat-panel" style={{ flex: 1, overflow: "auto", marginBottom: 16, padding: 20, display: "flex", flexDirection: "column", gap: 16, width: "100%", minWidth: 0 }}>
          {messages.map((msg) => (
            <div key={msg.id} className="ai-chat-message" style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start", width: "100%" }}>
              <div style={{
                maxWidth: "100%",
                padding: "12px 16px",
                borderRadius: msg.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                background: msg.isError
                  ? "rgba(239, 68, 68, 0.1)"
                  : msg.role === "user"
                  ? "var(--text-primary)"
                  : "var(--bg-hover)",
                border: msg.isError
                  ? "1px solid rgba(239, 68, 68, 0.3)"
                  : msg.role === "user"
                  ? "none"
                  : "none",
                color: msg.isError
                  ? "var(--error)"
                  : msg.role === "user"
                  ? "var(--bg-base)"
                  : "var(--text-primary)",
                fontSize: 14,
                lineHeight: 1.6,
              }}>
                {msg.isError && <span style={{ fontWeight: 600, display: "block", marginBottom: 4 }}>Error</span>}
                <AnimatedMarkdownRenderer content={msg.content} animate={msg.animate} />
              </div>
            </div>
          ))}
          {loading && (
            <div style={{ display: "flex", gap: 6, padding: 12 }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{
                  width: 8, height: 8, borderRadius: "50%",
                  background: "var(--primary-400)",
                  animation: `float 1s ease-in-out ${i * 0.15}s infinite`,
                }} />
              ))}
            </div>
          )}
        </div>

        {/* Suggestions */}
        {messages.length <= 1 && (
          <div className="ai-suggestion-row" style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
            {suggestions.map(s => (
              <button key={s} className="btn btn-secondary btn-sm ai-suggestion-button" style={{ fontSize: 12 }}
                onClick={() => handleSend(s)}>
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Input */}
        <div className="ai-input-row dashed-zone" style={{ display: "flex", gap: 10, alignItems: "center", background: "var(--bg-card)", padding: 12, borderRadius: "var(--radius-lg)" }}>
          <input
            type="text"
            className="input"
            placeholder="Ask me to generate content, suggest hashtags, analyze trends..."
            value={message}
            onChange={e => setMessage(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleSend()}
            style={{ flex: 1, border: "none", boxShadow: "none", background: "transparent", padding: "8px 4px", fontSize: 14 }}
          />
          <button className="btn btn-primary" style={{ height: "40px", padding: "0 20px" }} onClick={() => handleSend()} disabled={loading || !message.trim()}>
            <SparklesIcon size={16} /> Generate
          </button>
        </div>
      </div>
    </div>
  );
}

// Simple Helper for PlusIcon since we need it in the sidebar
function PlusIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19"></line>
      <line x1="5" y1="12" x2="19" y2="12"></line>
    </svg>
  );
}

function AnimatedMarkdownRenderer({ content, animate }: { content: string; animate?: boolean }) {
  const [displayed, setDisplayed] = useState(animate ? "" : content);

  useEffect(() => {
    if (!animate) {
      setDisplayed(content);
      return;
    }
    
    // Reset if content changes but animate is true
    setDisplayed("");
    let i = 0;
    const timer = setInterval(() => {
      i++;
      setDisplayed(content.slice(0, i));
      if (i >= content.length) {
        clearInterval(timer);
      }
    }, 12);

    return () => clearInterval(timer);
  }, [content, animate]);

  // Auto-scroll during typing animation
  useEffect(() => {
    if (animate) {
      const panel = document.querySelector('.ai-chat-panel');
      if (panel) {
        panel.scrollTop = panel.scrollHeight;
      }
    }
  }, [displayed, animate]);

  return (
    <>
      <MarkdownRenderer content={displayed} />
      {animate && displayed.length < content.length && (
        <span style={{ display: "inline-block", width: 4, height: 14, background: "var(--primary-500)", marginLeft: 2, verticalAlign: "middle", animation: "blink 1s step-end infinite" }} />
      )}
    </>
  );
}

function MarkdownRenderer({ content }: { content: string }) {
  if (!content) return null;

  return (
    <ReactMarkdown
      components={{
        h1: ({ children }) => <h1 style={{ fontSize: 18, fontWeight: 800, marginTop: 12, marginBottom: 6, color: "inherit" }}>{children}</h1>,
        h2: ({ children }) => <h2 style={{ fontSize: 16, fontWeight: 700, marginTop: 10, marginBottom: 4, color: "inherit" }}>{children}</h2>,
        h3: ({ children }) => <h3 style={{ fontSize: 15, fontWeight: 600, marginTop: 8, marginBottom: 2, color: "inherit" }}>{children}</h3>,
        p: ({ children }) => <p style={{ margin: "4px 0" }}>{children}</p>,
        ul: ({ children }) => <ul style={{ paddingLeft: 18, margin: "4px 0", listStyleType: "disc" }}>{children}</ul>,
        ol: ({ children }) => <ol style={{ paddingLeft: 18, margin: "4px 0", listStyleType: "decimal" }}>{children}</ol>,
        li: ({ children }) => <li style={{ margin: "2px 0" }}>{children}</li>,
        strong: ({ children }) => <strong style={{ fontWeight: 700 }}>{children}</strong>,
        pre: ({ children }) => (
          <pre
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              padding: 12,
              overflowX: "auto",
              fontFamily: "monospace",
              fontSize: 13,
              marginTop: 6,
              marginBottom: 6,
            }}
          >
            {children}
          </pre>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
}
