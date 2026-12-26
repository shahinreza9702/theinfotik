"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  CornerDownRight,
  ExternalLink,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { CommentStatusBadge, PaginationControls } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  apiFetch,
  type ApiMeta,
  type Comment,
  type CommentCounts,
  type CommentStatus,
  errorMessage,
  formatDateTime,
  formatNumber,
  initials,
  timeAgo,
} from "@/lib/api";
import { COMMENT_STATUS_LABELS, ROLE_LABELS } from "@/lib/admin";
import { cn } from "@/lib/utils";

type FilterStatus = "ALL" | CommentStatus;
const FILTERS: FilterStatus[] = ["ALL", "PENDING", "APPROVED", "REJECTED"];
const EMPTY_COUNTS: CommentCounts = { ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 };

interface CommentMeta extends ApiMeta {
  counts?: CommentCounts;
}

interface BusyAction {
  id: string;
  kind: "APPROVED" | "REJECTED" | "PENDING";
}

export default function AdminCommentsPage() {
  const [comments, setComments] = React.useState<Comment[]>([]);
  const [meta, setMeta] = React.useState<CommentMeta | undefined>();
  const [counts, setCounts] = React.useState<CommentCounts>(EMPTY_COUNTS);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [status, setStatus] = React.useState<FilterStatus>("PENDING");
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [busy, setBusy] = React.useState<BusyAction | null>(null);
  const [deleting, setDeleting] = React.useState<Comment | null>(null);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      scope: "admin",
      page: String(page),
      limit: "10",
      sort: "newest",
    });
    if (status !== "ALL") params.set("status", status);
    if (debouncedQuery) params.set("q", debouncedQuery);

    apiFetch<Comment[]>(`/comments?${params.toString()}`)
      .then((payload) => {
        if (!active) return;
        const nextMeta = payload.meta as CommentMeta | undefined;
        setComments(payload.data);
        setMeta(nextMeta);
        if (nextMeta?.counts) setCounts(nextMeta.counts);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load comments."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status, debouncedQuery, page, reloadKey]);

  function reload() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  function changeStatus(next: FilterStatus) {
    if (next === status) return;
    setLoading(true);
    setStatus(next);
    setPage(1);
  }

  function changeQuery(value: string) {
    setQuery(value);
    setLoading(true);
  }

  async function moderate(comment: Comment, nextStatus: CommentStatus) {
    if (busy) return;
    setBusy({ id: comment.id, kind: nextStatus });
    try {
      await apiFetch<Comment>(`/comments/${encodeURIComponent(comment.id)}/status`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      toast.success(
        nextStatus === "APPROVED"
          ? "Comment approved and published."
          : nextStatus === "REJECTED"
            ? "Comment rejected."
            : "Comment moved back to pending."
      );
      setReloadKey((key) => key + 1);
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the comment."));
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await apiFetch(`/comments/${encodeURIComponent(deleting.id)}`, { method: "DELETE" });
      toast.success("Comment deleted.");
      if (comments.length === 1 && page > 1) setPage(page - 1);
      setReloadKey((key) => key + 1);
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the comment."));
      throw err;
    }
  }

  const hasSearch = Boolean(debouncedQuery);

  return (
    <div>
      <PageHeader
        title="Comments"
        description="Review reader comments, approve or reject submissions and keep discussions healthy."
      />

      <div className="mb-4 rounded-2xl border border-border bg-card p-3 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter comments by status">
            {FILTERS.map((filter) => {
              const active = status === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => changeStatus(filter)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {filter === "ALL" ? "All" : COMMENT_STATUS_LABELS[filter]}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums",
                      active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
                    )}
                  >
                    {formatNumber(counts[filter])}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => changeQuery(event.target.value)}
                placeholder="Search comments, users or articles"
                className="pl-9"
                aria-label="Search comments"
              />
            </div>
            <Button variant="outline" onClick={reload} disabled={loading || Boolean(busy)}>
              <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="rounded-2xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-start gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-44" />
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-16 w-full rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Comments unavailable" message={error} onRetry={reload} />
      ) : comments.length === 0 ? (
        <EmptyState
          icon={status === "PENDING" ? ShieldAlert : MessageSquare}
          title={
            hasSearch
              ? "No comments match your search"
              : status === "PENDING"
                ? "Moderation queue is clear"
                : status === "ALL"
                  ? "No comments yet"
                  : `No ${COMMENT_STATUS_LABELS[status].toLowerCase()} comments`
          }
          description={
            hasSearch
              ? "Try a different search term or switch to another status tab."
              : status === "PENDING"
                ? "New reader comments waiting for review will appear here."
                : status === "ALL"
                  ? "When readers join the conversation on published articles, their comments will show up here."
                  : "Comments in this state will appear here once they are moderated."
          }
          action={
            hasSearch ? (
              <Button variant="outline" onClick={() => changeQuery("")}>
                Clear search
              </Button>
            ) : status !== "ALL" ? (
              <Button variant="outline" onClick={() => changeStatus("ALL")}>
                View all comments
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="space-y-4">
            {comments.map((comment) => {
              const approving = busy?.id === comment.id && busy.kind === "APPROVED";
              const rejecting = busy?.id === comment.id && busy.kind === "REJECTED";
              const pending = busy?.id === comment.id && busy.kind === "PENDING";
              const rowBusy = busy?.id === comment.id;
              return (
                <article
                  key={comment.id}
                  className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
                >
                  <div className="flex flex-col gap-3 border-b border-border bg-muted/20 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                      {comment.user.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={comment.user.avatarUrl}
                          alt=""
                          className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-bold text-white">
                          {initials(comment.user.name) || <UserRound className="h-4 w-4" />}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-foreground">
                          <span className="truncate">{comment.user.name}</span>
                          <span className="text-xs font-normal text-muted-foreground">
                            @{comment.user.username}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {ROLE_LABELS[comment.user.role] ?? comment.user.role}
                          </Badge>
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground" title={formatDateTime(comment.createdAt)}>
                          {timeAgo(comment.createdAt)}
                          {comment.moderator
                            ? ` · Moderated by ${comment.moderator.name}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <CommentStatusBadge status={comment.status} />
                    </div>
                  </div>

                  <div className="px-5 py-4 sm:px-6">
                    {comment.article ? (
                      <Link
                        href={`/${comment.article.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mb-3 inline-flex max-w-full items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                      >
                        <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{comment.article.title}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </Link>
                    ) : null}

                    <p className="whitespace-pre-wrap break-words rounded-xl border border-border bg-background px-4 py-3 text-sm leading-relaxed text-foreground">
                      {comment.content}
                    </p>

                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <CornerDownRight className="h-3.5 w-3.5" />
                        {formatNumber(comment.repliesCount ?? 0)}{" "}
                        {(comment.repliesCount ?? 0) === 1 ? "reply" : "replies"}
                        <span className="mx-1 text-border">|</span>
                        {formatDateTime(comment.createdAt)}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {comment.status !== "APPROVED" ? (
                          <Button
                            variant="success"
                            size="sm"
                            onClick={() => void moderate(comment, "APPROVED")}
                            disabled={rowBusy}
                          >
                            {approving ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            Approve
                          </Button>
                        ) : null}
                        {comment.status !== "REJECTED" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => void moderate(comment, "REJECTED")}
                            disabled={rowBusy}
                          >
                            {rejecting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <X className="h-3.5 w-3.5" />
                            )}
                            Reject
                          </Button>
                        ) : null}
                        {comment.status !== "PENDING" ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void moderate(comment, "PENDING")}
                            disabled={rowBusy}
                          >
                            {pending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <ShieldAlert className="h-3.5 w-3.5" />
                            )}
                            Move to pending
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setDeleting(comment)}
                          disabled={rowBusy}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <PaginationControls
            meta={meta}
            onPageChange={(next) => {
              setLoading(true);
              setPage(next);
            }}
            disabled={loading}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete this comment?"
        description={
          deleting && (deleting.repliesCount ?? 0) > 0
            ? `This comment has ${deleting.repliesCount} ${deleting.repliesCount === 1 ? "reply" : "replies"}. Deleting it permanently removes the comment and its entire reply thread. This action cannot be undone.`
            : "This permanently removes the comment from the article. This action cannot be undone."
        }
        confirmLabel="Delete comment"
        onConfirm={handleDelete}
      />
    </div>
  );
}
