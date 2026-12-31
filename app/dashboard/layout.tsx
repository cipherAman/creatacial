"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronRight,
  CircleUserRound,
  ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeft,
  PenLine,
  Plus,
  Search,
  Settings2,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import { Logo } from "@/components/logo";
import { gql } from "@/lib/graphql-client";
import { authClient } from "@/lib/auth-client";
import "./dashboard.css";

const sections = [
  {
    label: "Workspace",
    pages: [
      { href: "/dashboard", icon: LayoutDashboard, label: "Overview" },
      {
        href: "/dashboard/analytics",
        icon: ChartNoAxesCombined,
        label: "Analytics",
      },
      { href: "/dashboard/calendar", icon: CalendarDays, label: "Calendar" },
      { href: "/dashboard/inbox", icon: Inbox, label: "Inbox" },
      { href: "/dashboard/accounts", icon: UsersRound, label: "Accounts" },
    ],
  },
  {
    label: "Studio",
    pages: [
      { href: "/dashboard/compose", icon: PenLine, label: "Compose" },
      { href: "/dashboard/media", icon: ImageIcon, label: "Media library" },
      { href: "/dashboard/ai", icon: Sparkles, label: "AI Assistant" },
    ],
  },
];
const utilities = [
  { href: "/docs", icon: BookOpen, label: "Help & docs" },
  { href: "/dashboard/settings", icon: Settings2, label: "Settings" },
];
const pages = [...sections.flatMap(({ pages }) => pages), ...utilities];

function PageSearch() {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const matches = pages.filter(({ label }) =>
    label.toLowerCase().includes(query.trim().toLowerCase())
  );

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (document.querySelector("dialog[open]")) return;
        dialog.current?.showModal();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <>
      <button
        className="page-search"
        onClick={() => dialog.current?.showModal()}
        aria-label="Search pages"
        aria-keyshortcuts="Control+k Meta+k"
      >
        <Search size={17} />
        <span>Search pages</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog
        ref={dialog}
        className="workspace-dialog search-dialog"
        aria-label="Search pages"
        onClose={() => setQuery("")}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <div className="search-field">
            <Search size={19} />
            <input
              autoFocus
              placeholder="Search pages…"
              aria-label="Search pages"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches[0]) {
                  dialog.current?.close();
                  router.push(matches[0].href);
                }
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  dialog.current?.querySelector("a")?.focus();
                }
              }}
            />
            <button
              aria-label="Close search"
              className="work-icon"
              onClick={() => dialog.current?.close()}
            >
              <X size={18} />
            </button>
          </div>
          <div className="search-results">
            {matches.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => dialog.current?.close()}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                  e.preventDefault();
                  const next =
                    e.key === "ArrowDown"
                      ? e.currentTarget.nextElementSibling
                      : e.currentTarget.previousElementSibling;
                  if (next instanceof HTMLElement) next.focus();
                  else dialog.current?.querySelector("input")?.focus();
                }}
              >
                <Icon size={17} />
                {label}
                <ChevronRight size={15} />
              </Link>
            ))}
            {!matches.length && <p role="status">No matching pages</p>}
          </div>
        </div>
      </dialog>
    </>
  );
}

interface UserProfile {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const close = () => drawer.current?.close();
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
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
          console.error(
            "Failed to fetch session from Better Auth Client:",
            err
          );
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
        const data = await gql<{
          me: UserProfile;
          unreadNotificationCount: number;
        }>(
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
        document.cookie =
          "session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
        document.cookie =
          "better-auth.session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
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
      document.cookie =
        "session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
      document.cookie =
        "better-auth.session_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;";
      window.location.href = "/login";
    }
  };

  const current = pages.find((page) => page.href === pathname);
  const name = user?.name || user?.email || "";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  const links = (items: typeof pages) =>
    items.map(({ href, label, icon: Icon }) => (
      <Link
        key={href}
        href={href}
        className="work-link"
        aria-label={label}
        title={label}
        aria-current={pathname === href ? "page" : undefined}
        onClick={() => drawer.current?.close()}
      >
        <Icon size={18} />
        <span>{label}</span>
        {href === "/dashboard/inbox" && unreadNotifications > 0 && (
          <small>{unreadNotifications}</small>
        )}
      </Link>
    ));

  const navigation = (
    <>
      <div className="work-brand">
        <Link
          href="/dashboard"
          aria-label="Creatacial home"
          onClick={() => drawer.current?.close()}
        >
          <Logo size={38} /> <span>Creatacial</span>
        </Link>
        <button
          className="work-icon mobile-only"
          aria-label="Close navigation"
          onClick={() => drawer.current?.close()}
        >
          <X size={18} />
        </button>
      </div>
      <nav aria-label="Dashboard">
        {sections.map(({ label, pages }) => (
          <div className="work-section" key={label}>
            <h2>{label}</h2>
            {links(pages)}
          </div>
        ))}
      </nav>
      <div className="work-tools">{links(utilities)}</div>
      <div className="work-profile">
        <Link
          href="/dashboard/settings"
          onClick={() => drawer.current?.close()}
          title={name || "Profile"}
        >
          <span className="work-avatar">
            {user?.avatarUrl ? (
              <img src={user.avatarUrl} alt="" />
            ) : (
              initials || <CircleUserRound size={18} />
            )}
          </span>
          <span className="work-identity">
            <strong>{name || "Loading…"}</strong>
            <small>{user?.email}</small>
          </span>
        </Link>
        <button
          className="work-icon"
          onClick={handleLogout}
          aria-label="Log out"
          title="Log out"
        >
          <LogOut size={17} />
        </button>
      </div>
    </>
  );

  return (
    <div
      className={collapsed ? "dashboard-shell work-compact" : "dashboard-shell"}
    >
      <aside className="work-sidebar desktop-only">{navigation}</aside>
      <dialog
        className="work-drawer"
        aria-label="Navigation"
        ref={drawer}
        onClick={(e) => {
          if (e.currentTarget === e.target) drawer.current?.close();
        }}
      >
        <div className="work-sidebar">{navigation}</div>
      </dialog>
      <div className="dashboard-content">
        <header className="work-topbar">
          <button
            type="button"
            className="work-icon mobile-only"
            onClick={() => drawer.current?.showModal()}
            aria-label="Open navigation"
          >
            <Menu size={21} />
          </button>
          <button
            type="button"
            className="work-icon desktop-only"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <PanelLeft size={18} />
          </button>
          <span className="work-crumb">
            <span>Workspace</span>
            <ChevronRight size={14} />
            {current?.label}
          </span>
          <PageSearch />
          <Link
            href="/dashboard/inbox"
            aria-label={`Notifications, ${unreadNotifications} unread`}
            className="work-icon work-bell"
          >
            <Bell size={19} />
            {unreadNotifications > 0 && <i />}
          </Link>
          <Link
            href="/dashboard/compose"
            aria-label="New post"
            className="work-action work-primary"
          >
            <Plus size={17} />
            <span>New post</span>
          </Link>
        </header>
        <main className="dashboard-main">
          {user ? (
            children
          ) : (
            <div className="work-loading" role="status">
              <span />
              Verifying session…
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
