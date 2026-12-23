"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getMe, logout, Role, User } from "@/lib/api";

interface NavItem {
  href: string;
  label: string;
  roles: Role[];
}

const NAV: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", roles: ["SUPER_ADMIN", "ADMIN", "EDITOR", "MODERATOR"] },
  { href: "/admin/articles", label: "Articles", roles: ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR"] },
  { href: "/admin/articles?status=PENDING_REVIEW", label: "Review Queue", roles: ["SUPER_ADMIN", "ADMIN", "EDITOR"] },
  { href: "/admin/categories", label: "Categories", roles: ["SUPER_ADMIN", "ADMIN"] },
  { href: "/admin/tags", label: "Tags", roles: ["SUPER_ADMIN", "ADMIN", "EDITOR"] },
  { href: "/admin/comments", label: "Comments", roles: ["SUPER_ADMIN", "ADMIN", "MODERATOR"] },
  { href: "/admin/media", label: "Media", roles: ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR"] },
  { href: "/admin/users", label: "Users", roles: ["SUPER_ADMIN", "ADMIN"] },
  { href: "/admin/notifications", label: "Notifications", roles: ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "MODERATOR"] },
  { href: "/admin/audit-logs", label: "Audit Logs", roles: ["SUPER_ADMIN", "ADMIN"] },
  { href: "/admin/settings", label: "Settings", roles: ["SUPER_ADMIN", "ADMIN"] },
];

const STAFF_ROLES: Role[] = ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "MODERATOR"];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "denied">("loading");

  useEffect(() => {
    if (pathname === "/admin/login") return;
    let active = true;
    setState("loading");
    getMe()
      .then((me) => {
        if (!active) return;
        if (!me) {
          router.replace(`/login?next=${encodeURIComponent(pathname || "/admin")}`);
          return;
        }
        if (!STAFF_ROLES.includes(me.role)) {
          setState("denied");
          return;
        }
        setUser(me);
        setState("ready");
        if (me.role === "AUTHOR" && (pathname === "/admin" || pathname === "/admin/dashboard")) {
          router.replace("/admin/articles");
        }
        if (me.role === "MODERATOR" && pathname.startsWith("/admin/articles")) {
          router.replace("/admin/comments");
        }
      })
      .catch(() => {
        if (active) router.replace("/login?next=/admin");
      });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  if (pathname === "/admin/login") return <>{children}</>;

  if (state === "loading") {
    return (
      <div className="admin-loading" role="status">
        <div className="skeleton skeleton--title" />
        <p>Checking admin access…</p>
      </div>
    );
  }

  if (state === "denied" || !user) {
    return (
      <div className="admin-denied">
        <h1>Access denied</h1>
        <p>Your account does not have access to the admin panel.</p>
        <Link className="btn btn--primary" href="/account">Go to my account</Link>
      </div>
    );
  }

  const items = NAV.filter((item) => item.roles.includes(user.role));

  async function handleLogout() {
    await logout().catch(() => undefined);
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link href="/admin/dashboard" className="admin-brand">
          <span className="admin-brand__name">The Infotik</span>
          <span className="admin-brand__tag">Editorial Desk</span>
        </Link>
        <nav className="admin-nav" aria-label="Admin navigation">
          {items.map((item) => {
            const base = item.href.split("?")[0];
            const isActive =
              item.href.includes("status=")
                ? pathname === "/admin/articles" && typeof window !== "undefined" && window.location.search.includes("PENDING_REVIEW")
                : pathname === base || (base !== "/admin/dashboard" && pathname.startsWith(`${base}/`));
            return (
              <Link key={item.href} href={item.href} className={`admin-nav__link ${isActive ? "is-active" : ""}`}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="admin-sidebar__footer">
          <Link href="/" className="admin-nav__link">← View site</Link>
          <Link href="/account" className="admin-nav__link">My account</Link>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-topbar__eyebrow">Admin panel</span>
          </div>
          <div className="admin-topbar__user">
            <span>
              <strong>{user.name}</strong>
              <span className="badge">{user.role.replace("_", " ")}</span>
            </span>
            <button className="btn btn--sm" type="button" onClick={handleLogout}>
              Sign out
            </button>
          </div>
        </header>
        <div className="admin-content">{children}</div>
      </div>
    </div>
  );
}
