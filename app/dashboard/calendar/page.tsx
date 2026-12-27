"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { CalendarIcon } from "@/components/icons";
import { gql } from "@/lib/graphql-client";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hours = Array.from({ length: 24 }, (_, i) => `${i.toString().padStart(2, "0")}:00`);

interface PostPlatformEntry {
  platform: string;
}

interface ScheduledPost {
  id: string;
  content: string;
  scheduledAt: string;
  platforms: PostPlatformEntry[];
}

const platformColors: Record<string, string> = {
  THREADS: "var(--primary-500)",
  INSTAGRAM: "#E4405F",
  LINKEDIN: "#0A66C2",
  YOUTUBE: "#FF0000",
  FACEBOOK: "#1877F2",
};

export default function CalendarPage() {
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDay, setSelectedDay] = useState<number>(() => {
    const d = new Date().getDay();
    return d === 0 ? 6 : d - 1;
  });

  useEffect(() => {
    const controller = new AbortController();
    async function loadScheduled() {
      try {
        const data = await gql<{ scheduledPosts: ScheduledPost[] }>(
          `query GetScheduledPosts {
            scheduledPosts {
              id
              content
              scheduledAt
              platforms {
                platform
              }
            }
          }`,
          undefined,
          { signal: controller.signal }
        );
        if (!controller.signal.aborted) {
          setPosts(data.scheduledPosts);
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setError(err.message || "Failed to load scheduled posts");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }
    void loadScheduled();
    return () => controller.abort();
  }, []);

  const getDayIndex = (dateStr: string) => {
    const date = new Date(dateStr);
    const day = date.getDay();
    return day === 0 ? 6 : day - 1;
  };

  const getHourBucket = (dateStr: string) => {
    const date = new Date(dateStr);
    const hr = date.getHours();
    if (hr < 9) return 8;
    if (hr < 11) return 10;
    if (hr < 13) return 12;
    if (hr < 15) return 14;
    if (hr < 17) return 16;
    return 18;
  };

  if (loading) {
    return (
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", minHeight: 400 }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 15 }}>Loading content schedule...</div>
      </div>
    );
  }

  const todayIdx = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;
  const mobileDayPosts = posts
    .filter((p) => getDayIndex(p.scheduledAt) === selectedDay)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

  return (
    <div>
      <div className="animate-fade-in" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>
            <CalendarIcon size={24} /> Content Calendar
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
            Visual overview of your scheduled content.
          </p>
        </div>
        <Link href="/dashboard/compose" className="btn btn-primary btn-sm">
          + Schedule Post
        </Link>
      </div>

      {error && (
        <div style={{ padding: 14, borderRadius: "var(--radius-md)", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--error)", marginBottom: 24 }}>
          {error}
        </div>
      )}

      {/* Mobile Day Switcher + Agenda View */}
      <div className="calendar-mobile-agenda animate-fade-in-up stagger-1">
        <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 10, marginBottom: 12 }}>
          {days.map((day, i) => {
            const count = posts.filter((p) => getDayIndex(p.scheduledAt) === i).length;
            const isSelected = selectedDay === i;
            return (
              <button
                type="button"
                key={day}
                onClick={() => setSelectedDay(i)}
                className={`btn btn-sm ${isSelected ? "btn-primary" : "btn-secondary"}`}
                style={{ flexShrink: 0, padding: "8px 12px", fontSize: 12 }}
              >
                <span>{day}</span>
                {count > 0 && (
                  <span style={{
                    fontSize: 10,
                    padding: "1px 6px",
                    borderRadius: 999,
                    background: isSelected ? "rgba(255,255,255,0.2)" : "var(--bg-hover)",
                  }}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="card" style={{ padding: 16 }}>
          <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
            {days[selectedDay]} Schedule ({mobileDayPosts.length})
          </h3>
          {mobileDayPosts.length === 0 ? (
            <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
              No posts scheduled for {days[selectedDay]}.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {mobileDayPosts.map((post) => {
                const platform = post.platforms[0]?.platform || "THREADS";
                const color = platformColors[platform] || "var(--primary-500)";
                const formattedTime = new Date(post.scheduledAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                });
                return (
                  <Link
                    key={post.id}
                    href={`/dashboard/compose?edit=${post.id}`}
                    className="glass-card"
                    style={{
                      display: "block",
                      textDecoration: "none",
                      color: "inherit",
                      padding: 12,
                      borderLeft: `3px solid ${color}`,
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{post.content}</div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {platform} · {formattedTime}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Desktop Weekly Grid */}
      <div className="card animate-fade-in-up stagger-1 calendar-desktop-grid" style={{ overflowX: "auto", padding: 0 }}>
        <div style={{ display: "grid", gridTemplateColumns: "64px repeat(7, minmax(110px, 1fr))", minWidth: 834 }}>
          {/* Header */}
          <div style={{ padding: "12px 8px", borderBottom: "1px dashed var(--border-strong)", position: "sticky", left: 0, background: "var(--bg-card)", zIndex: 2 }} />
          {days.map((day, i) => (
            <div key={day} style={{
              padding: "12px", textAlign: "center",
              borderBottom: "1px dashed var(--border-strong)",
              borderLeft: "1px dashed var(--border-strong)",
              fontSize: 13, fontWeight: 600,
              color: i === todayIdx ? "var(--text-primary)" : "var(--text-secondary)",
              background: i === todayIdx ? "var(--bg-hover)" : "transparent",
            }}>
              {day}
            </div>
          ))}

          {/* Time slots */}
          {[8, 10, 12, 14, 16, 18].map(hour => (
            <div key={`row-${hour}`} style={{ display: "contents" }}>
              <div style={{
                padding: "20px 8px", fontSize: 11, color: "var(--text-muted)",
                borderBottom: "1px dashed var(--border-strong)",
                fontFamily: "var(--font-mono)",
                position: "sticky", left: 0, background: "var(--bg-card)", zIndex: 2,
              }}>
                {hours[hour]}
              </div>
              {days.map((_, dayIdx) => {
                const dayPosts = posts.filter(
                  (p) => getDayIndex(p.scheduledAt) === dayIdx && getHourBucket(p.scheduledAt) === hour
                );
                return (
                  <div key={`${hour}-${dayIdx}`} style={{
                    padding: "4px",
                    borderBottom: "1px dashed var(--border-strong)",
                    borderLeft: "1px dashed var(--border-strong)",
                    minHeight: 80,
                    minWidth: 0,
                  }}>
                    {dayPosts.map((post) => {
                      const platform = post.platforms[0]?.platform || "THREADS";
                      const color = platformColors[platform] || "var(--primary-500)";
                      const formattedTime = new Date(post.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                      return (
                        <Link
                          key={post.id}
                          href={`/dashboard/compose?edit=${post.id}`}
                          className="glass-card"
                          style={{
                            display: "block",
                            textDecoration: "none",
                            color: "inherit",
                            padding: "6px 8px",
                            borderLeft: `3px solid ${color}`,
                            cursor: "pointer",
                            fontSize: 11,
                            marginBottom: 4,
                          }}
                        >
                          <div style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={post.content}>
                            {post.content}
                          </div>
                          <div style={{ color: "var(--text-muted)", fontSize: 10 }}>
                            {platform} · {formattedTime}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
