"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  HomeIcon, ChartIcon, ComposeIcon, CalendarIcon, SparklesIcon,
  InboxIcon, ImageIcon, SettingsIcon, BellIcon, SearchIcon,
  UsersIcon, LogoutIcon, PlusIcon,
} from "@/components/icons";
import { Logo } from "@/components/logo";
import { gql } from "@/lib/graphql-client";
import { authClient } from "@/lib/auth-client";

const navItems = [
  { href: "/dashboard", icon: <HomeIcon size={18} />, label: "Overview" },
  { href: "/dashboard/analytics", icon: <ChartIcon size={18} />, label: "Analytics" },
  { href: "/dashboard/compose", icon: <ComposeIcon size={18} />, label: "Compose" },
  { href: "/dashboard/calendar", icon: <CalendarIcon size={18} />, label: "Calendar" },
  { href: "/dashboard/ai", icon: <SparklesIcon size={18} />, label: "AI Assistant" },
  { href: "/dashboard/inbox", icon: <InboxIcon size={18} />, label: "Inbox" },
  { href: "/dashboard/media", icon: <ImageIcon size={18} />, label: "Media" },
  { href: "/dashboard/accounts", icon: <UsersIcon size={18} />, label: "Accounts" },
];

const bottomItems = [
  { href: "/dashboard/settings", icon: <SettingsIcon size={18} />, label: "Settings" },
];

interface UserProfile {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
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

  useEffect(() => {
    const controller = new AbortController();

    async function loadUser() {
      let token = localStorage.getItem("session_token");
      if (!token) {
        try {
          const { data: sessionData } = await authClient.getSession();
          if (sessionData?.session?.token) {
            token = sessionData.session.token;
            localStorage.setItem("session_token", token);
          }
        } catch (err) {
          console.error("Failed to fetch session from Better Auth Client:", err);
        }
      }

      if (!token) {
        localStorage.removeItem("cached_user_profile");
        window.location.href = "/login";
        return;
      }

      try {
        const cached = localStorage.getItem("cached_user_profile");
        if (cached) {
          setUser(JSON.parse(cached));
        }
      } catch {
        // ignore invalid cached profile
      }

      try {
        const data = await gql<{ me: UserProfile; unreadNotificationCount: number }>(
          `query GetDashboardUser {
            me {
              id
              name
              email
              avatarUrl
            }
            unreadNotificationCount
          }`,
          undefined,
          { signal: controller.signal }
        );
        if (!controller.signal.aborted) {
          setUser(data.me);
          localStorage.setItem("cached_user_profile", JSON.stringify(data.me));
          setUnreadNotifications(data.unreadNotificationCount);
        }
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        console.error("Failed to load user session info", err);
        localStorage.removeItem("session_token");
        localStorage.removeItem("cached_user_profile");
        document.cookie = "session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
        document.cookie = "better-auth.session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
        window.location.href = "/login";
      }
    }
    void loadUser();
    return () => controller.abort();
  }, []);

  const handleLogout = async () => {
    try {
      await authClient.signOut();
      await gql(`
        mutation LogoutUser {
          logout
        }
      `);
    } catch (err) {
      console.error("Error calling logout mutation", err);
    } finally {
      localStorage.removeItem("session_token");
      localStorage.removeItem("cached_user_profile");
      document.cookie = "session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
      document.cookie = "better-auth.session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
      window.location.href = "/login";
    }
  };

  const getAvatarGradient = (str: string) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c1 = `hsl(${Math.abs(hash) % 360}, 75%, 65%)`;
    const c2 = `hsl(${(Math.abs(hash) + 45) % 360}, 75%, 45%)`;
    return `linear-gradient(135deg, ${c1}, ${c2})`;
  };

  return (
    <div className="dashboard-shell">
      <div className="mesh-bg" />

      {isSidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${isSidebarOpen ? "sidebar-open" : ""}`}>
        <div style={{ padding: "20px 20px 16px", display: "flex", alignItems: "center", gap: 4 }}>
          <Logo size={42} />
          <span style={{ fontSize: 24, fontWeight: 800, color: "var(--text-primary)", letterSpacing: "-0.02em" }}>Creatacial</span>
        </div>

        <div style={{ padding: "0 12px 12px" }}>
          <Link
            href="/dashboard/compose"
            className="btn btn-primary"
            style={{ width: "100%", justifyContent: "center", fontSize: 13, padding: "10px 16px" }}
            onClick={() => setIsSidebarOpen(false)}
          >
            <PlusIcon size={16} />
            New Post
          </Link>
        </div>

        <nav style={{ flex: 1, padding: "4px 0", overflowY: "auto" }}>
          {navItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sidebar-link ${isActive ? "sidebar-link-active" : ""}`}
                onClick={() => setIsSidebarOpen(false)}
              >
                <span style={{ opacity: isActive ? 1 : 0.7 }}>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div style={{ borderTop: "1px solid var(--border)", padding: "8px 0" }}>
          {bottomItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sidebar-link ${isActive ? "sidebar-link-active" : ""}`}
                onClick={() => setIsSidebarOpen(false)}
              >
                <span style={{ opacity: isActive ? 1 : 0.7 }}>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
          <button
            onClick={handleLogout}
            className="sidebar-link"
            style={{ width: "calc(100% - 24px)", border: "none", background: "none", textAlign: "left", color: "var(--error)", cursor: "pointer" }}
          >
            <LogoutIcon size={18} />
            Logout
          </button>
        </div>

        <div style={{
          padding: "12px 16px",
          borderTop: "1px solid var(--border)",
          display: "flex", alignItems: "center", gap: 10,
        }}>
          <div style={{
            width: 32, height: 32, borderRadius: "var(--radius-full)",
            background: user?.avatarUrl ? "none" : (user ? getAvatarGradient(user.name || user.email) : "var(--bg-hover)"),
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 13, fontWeight: 600, color: "#fff",
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundImage: user?.avatarUrl ? `url(${user.avatarUrl})` : "none",
          }}>
            {!user?.avatarUrl && <Logo size={18} style={{ color: user ? "#fff" : "var(--text-primary)", marginLeft: 0, marginRight: 0 }} />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {user ? (user.name || user.email) : "Loading..."}
            </div>
            <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Free Plan</div>
          </div>
        </div>
      </aside>

      <div className="dashboard-content">
        <header className="topbar">
          <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
            <button
              type="button"
              className="mobile-menu-button btn btn-ghost btn-icon"
              onClick={() => setIsSidebarOpen((open) => !open)}
              aria-label={isSidebarOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isSidebarOpen}
            >
              <span aria-hidden="true" className="hamburger-lines">
                <span />
                <span />
                <span />
              </span>
            </button>

            <div ref={searchRef} style={{ position: "relative", maxWidth: 400, flex: 1, minWidth: 0 }}>
              <input
                type="text"
                placeholder="Search posts, accounts, analytics..."
                className="input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                style={{
                  paddingLeft: 36,
                  background: "var(--bg-surface)",
                  fontSize: 13,
                  height: 38,
                  width: "100%",
                }}
              />
              <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)", pointerEvents: "none", display: "flex", alignItems: "center" }}>
                <SearchIcon size={16} />
              </span>

              {isSearchFocused && searchQuery && (
                <div style={{
                  position: "absolute",
                  top: "calc(100% + 8px)",
                  left: 0,
                  right: 0,
                  minWidth: "min(280px, calc(100vw - 32px))",
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  boxShadow: "var(--shadow-lg)",
                  zIndex: 100,
                  maxHeight: 300,
                  overflowY: "auto",
                  padding: 8
                }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", padding: "4px 8px 8px" }}>Pages</div>
                  <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                    {[...navItems, ...bottomItems]
                      .filter(i => i.label.toLowerCase().includes(searchQuery.toLowerCase()))
                      .map((item) => (
                        <li key={item.href}>
                          <button 
                            onClick={() => {
                              router.push(item.href);
                              setSearchQuery("");
                              setIsSearchFocused(false);
                            }}
                            style={{ 
                              display: "flex", alignItems: "center", gap: 12, padding: "8px 12px", 
                              width: "100%", background: "transparent", border: "none", 
                              color: "var(--text-primary)", fontSize: 14, cursor: "pointer", 
                              textAlign: "left", borderRadius: "var(--radius-sm)" 
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = "var(--bg-hover)"}
                            onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                          >
                            <span style={{ color: "var(--text-muted)" }}>{item.icon}</span>
                            {item.label}
                          </button>
                        </li>
                      ))}
                    {[...navItems, ...bottomItems].filter(i => i.label.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 && (
                      <div style={{ padding: "12px 8px", fontSize: 13, color: "var(--text-muted)", textAlign: "center" }}>No results found for "{searchQuery}"</div>
                    )}
                  </ul>
                </div>
              )}
            </div>
          </div>

          <div className="topbar-actions" style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <Link href="/dashboard/inbox" aria-label="Notifications" className="btn btn-ghost btn-icon" style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
              <BellIcon size={18} />
              {unreadNotifications > 0 && (
                <span style={{
                  position: "absolute", top: 6, right: 6,
                  width: 8, height: 8, borderRadius: "50%",
                  background: "var(--error)", border: "2px solid var(--bg-base)",
                }} />
              )}
            </Link>

            <Link href="/dashboard/compose" aria-label="Compose new post" className="btn btn-primary btn-sm dashboard-compose-button" style={{ marginLeft: 8 }}>
              <PlusIcon size={14} />
              <span>Compose</span>
            </Link>
          </div>
        </header>

        <main className="dashboard-main" style={{ display: "flex", flexDirection: "column" }}>
          {user ? children : (
            <div style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
              minHeight: 320,
            }}>
              <svg
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="animate-spin"
                style={{ color: "var(--primary-500)" }}
              >
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeDasharray="32"
                  strokeDashoffset="12"
                  strokeLinecap="round"
                  opacity="0.25"
                />
                <path
                  d="M12 2C6.47715 2 2 6.47715 2 12"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
              <span style={{ fontSize: 13, fontWeight: 500, color: "var(--text-muted)", letterSpacing: "0.02em" }}>
                Verifying session...
              </span>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
