"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileCheck2,
  FilePenLine,
  FileText,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  apiFetch,
  errorMessage,
  formatDateTime,
  formatNumber,
  type NotificationItem,
  type NotificationsPayload,
  type NotificationType,
  timeAgo,
} from "@/lib/api";
import { cn } from "@/lib/utils";

type NotificationFilter = "ALL" | "UNREAD" | "READ";

const FILTERS: NotificationFilter[] = ["ALL", "UNREAD", "READ"];

const TYPE_META: Record<
  NotificationType,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    href: string;
  }
> = {
  ARTICLE_SUBMITTED: {
    label: "Article submitted",
    icon: FilePenLine,
    accent: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    href: "/admin/articles",
  },
  ARTICLE_APPROVED: {
    label: "Article approved",
    icon: FileCheck2,
    accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    href: "/admin/articles",
  },
  ARTICLE_REJECTED: {
    label: "Revision requested",
    icon: XCircle,
    accent: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    href: "/admin/articles",
  },
  ARTICLE_PUBLISHED: {
    label: "Article published",
    icon: FileText,
    accent: "bg-primary/10 text-primary",
    href: "/admin/articles",
  },
  COMMENT_PENDING: {
    label: "Comment awaiting review",
    icon: ShieldAlert,
    accent: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    href: "/admin/comments",
  },
  COMMENT_APPROVED: {
    label: "Comment approved",
    icon: CheckCircle2,
    accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    href: "/admin/comments",
  },
  COMMENT_REJECTED: {
    label: "Comment rejected",
    icon: MessageSquare,
    accent: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    href: "/admin/comments",
  },
  SYSTEM: {
    label: "System notice",
    icon: Bell,
    accent: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
    href: "/admin/notifications",
  },
};

function typeMeta(type: NotificationType) {
  return TYPE_META[type] ?? TYPE_META.SYSTEM;
}

function notifyRefresh() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("notifications:refresh"));
  }
}

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);
  const [filter, setFilter] = React.useState<NotificationFilter>("ALL");
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [markingAll, setMarkingAll] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    apiFetch<NotificationsPayload>("/notifications")
      .then((payload) => {
        if (!active) return;
        setNotifications(payload.data.notifications ?? []);
        setUnreadCount(payload.data.unreadCount ?? 0);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load your notifications."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  function reload() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  async function markRead(item: NotificationItem) {
    if (item.isRead || busyId) return;
    setBusyId(item.id);
    try {
      await apiFetch<NotificationItem>(`/notifications/${encodeURIComponent(item.id)}/read`, {
        method: "PATCH",
      });
      setNotifications((previous) =>
        previous.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry))
      );
      setUnreadCount((count) => Math.max(0, count - 1));
      notifyRefresh();
      toast.success("Notification marked as read.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not mark the notification as read."));
    } finally {
      setBusyId(null);
    }
  }

  async function markAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const payload = await apiFetch<{ updated: number }>("/notifications/read-all", {
        method: "POST",
      });
      const updated = payload.data.updated ?? 0;
      setNotifications((previous) => previous.map((entry) => ({ ...entry, isRead: true })));
      setUnreadCount(0);
      notifyRefresh();
      toast.success(updated > 0 ? `${updated} notification${updated === 1 ? "" : "s"} marked as read.` : "All caught up.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not mark all notifications as read."));
    } finally {
      setMarkingAll(false);
    }
  }

  const readCount = Math.max(0, notifications.length - unreadCount);
  const filtered = notifications.filter((item) => {
    if (filter === "UNREAD") return !item.isRead;
    if (filter === "READ") return item.isRead;
    return true;
  });

  const counts: Record<NotificationFilter, number> = {
    ALL: notifications.length,
    UNREAD: unreadCount,
    READ: readCount,
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Updates about your articles, moderation decisions and newsroom activity."
        actions={
          <>
            <Button variant="outline" onClick={reload} disabled={loading || markingAll}>
              <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
              Refresh
            </Button>
            <Button onClick={() => void markAllRead()} disabled={loading || markingAll || unreadCount === 0}>
              <CheckCheck className="h-4 w-4" />
              {markingAll ? "Marking…" : "Mark all as read"}
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter notifications">
          {FILTERS.map((value) => {
            const active = filter === value;
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(value)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {value === "ALL" ? "All" : value === "UNREAD" ? "Unread" : "Read"}
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums",
                    active
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {formatNumber(counts[value])}
                </span>
              </button>
            );
          })}
        </div>
        <p className="inline-flex items-center gap-2 px-1 text-xs text-muted-foreground">
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              unreadCount > 0 ? "bg-primary" : "bg-muted-foreground/40"
            )}
          />
          {unreadCount > 0
            ? `${formatNumber(unreadCount)} unread notification${unreadCount === 1 ? "" : "s"}`
            : "You are all caught up"}
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="flex items-start gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
            >
              <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Skeleton className="h-4 w-52" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="h-3 w-full max-w-xl" />
                <Skeleton className="h-3 w-40" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Notifications unavailable" message={error} onRetry={reload} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title="No notifications yet"
          description="When articles you write are reviewed or comments need moderation, updates will appear here."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={filter === "UNREAD" ? CheckCheck : Bell}
          title={filter === "UNREAD" ? "No unread notifications" : "No read notifications"}
          description={
            filter === "UNREAD"
              ? "You have read every notification in your inbox."
              : "Notifications you have already read will be listed here."
          }
          action={
            <Button variant="outline" onClick={() => setFilter("ALL")}>
              View all notifications
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map((item) => {
            const meta = typeMeta(item.type);
            const Icon = meta.icon;
            const busy = busyId === item.id;
            return (
              <li
                key={item.id}
                className={cn(
                  "relative flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm transition-colors sm:flex-row sm:items-start sm:p-5",
                  item.isRead ? "border-border" : "border-primary/30 bg-primary/[0.03]"
                )}
              >
                {!item.isRead ? (
                  <span
                    className="absolute left-0 top-5 h-8 w-1 rounded-r-full bg-primary"
                    aria-hidden="true"
                  />
                ) : null}
                <span
                  className={cn(
                    "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                    meta.accent
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <h2
                        className={cn(
                          "text-sm text-foreground",
                          item.isRead ? "font-medium" : "font-semibold"
                        )}
                      >
                        {item.title}
                      </h2>
                      {!item.isRead ? (
                        <Badge variant="default" className="h-5 px-1.5 text-[10px]">
                          New
                        </Badge>
                      ) : null}
                    </div>
                    <span
                      className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground"
                      title={formatDateTime(item.createdAt)}
                    >
                      <Clock className="h-3 w-3" />
                      {timeAgo(item.createdAt)}
                    </span>
                  </div>

                  <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
                    {item.message}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">
                      {meta.label}
                    </Badge>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={meta.href}>
                        {meta.href === "/admin/articles"
                          ? "Open articles"
                          : meta.href === "/admin/comments"
                            ? "Open comments"
                            : "View notifications"}
                      </Link>
                    </Button>
                    {!item.isRead ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void markRead(item)}
                        disabled={busy || markingAll}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {busy ? "Marking…" : "Mark as read"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
