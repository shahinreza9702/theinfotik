"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, clientApi, formatDateTime, getMe, User } from "@/lib/api";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export default function AccountOverviewPage() {
  const [user, setUser] = useState<User | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [bookmarkCount, setBookmarkCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    getMe().then((me) => { if (active) setUser(me); }).catch(() => undefined);
    clientApi<{ notifications: NotificationItem[]; unreadCount: number }>("/notifications")
      .then((data) => {
        if (!active) return;
        setNotifications(data.notifications);
        setUnread(data.unreadCount);
      })
      .catch(() => undefined);
    clientApi<unknown[]>("/bookmarks")
      .then((list) => { if (active) setBookmarkCount(list.length); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  async function markAllRead() {
    try {
      await apiFetch("/notifications/read-all", { method: "POST" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnread(0);
    } catch {
      // ignore
    }
  }

  async function markRead(id: string) {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: "PATCH" });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnread((count) => Math.max(0, count - 1));
    } catch {
      // ignore
    }
  }

  return (
    <div className="account-page">
      <h1 className="account-page__title">Hello{user ? `, ${user.name.split(" ")[0]}` : ""} 👋</h1>
      <p className="account-page__subtitle">Here is a quick overview of your TheInfoTik account.</p>

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-card__label">Role</span>
          <strong className="stat-card__value">{user?.role.replace(/_/g, " ") ?? "…"}</strong>
          <span className="stat-card__hint">Member since {formatDateTime(user?.createdAt)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Bookmarks</span>
          <strong className="stat-card__value">{bookmarkCount ?? "…"}</strong>
          <Link href="/account/bookmarks" className="stat-card__link">View bookmarks →</Link>
        </div>
        <div className="stat-card">
          <span className="stat-card__label">Unread notifications</span>
          <strong className="stat-card__value">{unread}</strong>
          <Link href="/account/settings" className="stat-card__link">Account settings →</Link>
        </div>
      </div>

      <section className="panel">
        <div className="panel__head">
          <h2>Notifications</h2>
          {unread > 0 && (
            <button className="btn btn--sm btn--ghost" type="button" onClick={markAllRead}>
              Mark all read
            </button>
          )}
        </div>
        {notifications.length === 0 ? (
          <p className="muted">You have no notifications yet.</p>
        ) : (
          <ul className="notification-list">
            {notifications.map((item) => (
              <li key={item.id} className={`notification-item ${item.isRead ? "" : "is-unread"}`}>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                  <span className="muted">{formatDateTime(item.createdAt)}</span>
                </div>
                {!item.isRead && (
                  <button className="btn btn--sm btn--ghost" type="button" onClick={() => markRead(item.id)}>
                    Mark read
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
