"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BrandMark from "@/components/layout/BrandMark";
import { getMe, initials, logout, User } from "@/lib/api";

const links = [
  { href: "/account", label: "Overview" },
  { href: "/account/bookmarks", label: "Bookmarks" },
  { href: "/account/settings", label: "Profile & Security" },
];

export default function AccountShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    getMe()
      .then((me) => {
        if (!active) return;
        if (!me) {
          router.replace(`/login?next=${encodeURIComponent(pathname || "/account")}`);
          return;
        }
        setUser(me);
      })
      .catch(() => {
        if (active) router.replace("/login?next=/account");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  if (loading) {
    return (
      <div className="account-shell account-shell--loading">
        <div className="account-loading" role="status">
          <span className="account-loading__spinner" aria-hidden="true" />
          <p>Checking your session…</p>
        </div>
      </div>
    );
  }
  if (!user) return null;

  const isStaff = ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "MODERATOR"].includes(user.role);
  const avatarText = initials(user.name || user.username);

  return (
    <div className="account-shell">
      <header className="account-topbar">
        <div className="account-topbar__inner">
          <Link href="/" className="brand" aria-label="TheInfoTik home">
            <span className="brand__mark">
              <BrandMark />
            </span>
            <span className="brand__text">
              <span className="brand__name">The Infotik</span>
              <span className="brand__tagline">Your source of information</span>
            </span>
          </Link>
          <div className="account-topbar__actions">
            <Link href="/" className="account-topbar__site-link">
              Back to site
            </Link>
            <span className="account-topbar__user">
              <span className="account-avatar" aria-hidden="true">
                {avatarText}
              </span>
              <span className="account-topbar__identity">
                <span className="account-topbar__name">{user.name}</span>
                <span className="badge">{user.role.replace(/_/g, " ")}</span>
              </span>
            </span>
            <button className="btn btn--ghost" type="button" onClick={handleLogout} disabled={loggingOut}>
              {loggingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      </header>
      <div className="account-layout">
        <aside className="account-sidebar">
          <div className="account-sidebar__profile">
            <span className="account-avatar account-avatar--lg" aria-hidden="true">
              {avatarText}
            </span>
            <div>
              <strong>{user.name}</strong>
              <span className="account-sidebar__username">@{user.username}</span>
            </div>
          </div>
          <nav className="account-nav" aria-label="Account navigation">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`account-nav__link ${pathname === link.href ? "is-active" : ""}`}
              >
                {link.label}
              </Link>
            ))}
            {isStaff && (
              <Link href="/admin/dashboard" className="account-nav__link account-nav__link--admin">
                Admin Dashboard <span aria-hidden="true">→</span>
              </Link>
            )}
          </nav>
        </aside>
        <main className="account-content">{children}</main>
      </div>
    </div>
  );
}
