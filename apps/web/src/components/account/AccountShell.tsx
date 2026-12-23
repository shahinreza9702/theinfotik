"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getMe, logout, User } from "@/lib/api";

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
        <p>Checking your session…</p>
      </div>
    );
  }
  if (!user) return null;

  const isStaff = ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "MODERATOR"].includes(user.role);

  return (
    <div className="account-shell">
      <header className="account-topbar">
        <Link href="/" className="brand">
          <span className="brand__text">
            <span className="brand__name">The Infotik</span>
          </span>
        </Link>
        <div className="account-topbar__actions">
          <span className="account-topbar__user">
            {user.name} <span className="badge">{user.role}</span>
          </span>
          <button className="btn btn--ghost" type="button" onClick={handleLogout} disabled={loggingOut}>
            {loggingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </header>
      <div className="account-layout">
        <aside className="account-sidebar">
          <nav aria-label="Account navigation">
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
                Admin Dashboard →
              </Link>
            )}
            <Link href="/" className="account-nav__link">
              ← Back to site
            </Link>
          </nav>
        </aside>
        <main className="account-content">{children}</main>
      </div>
    </div>
  );
}
