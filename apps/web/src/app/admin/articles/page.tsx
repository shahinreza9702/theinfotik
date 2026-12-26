"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ExternalLink,
  Eye,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useAdminUser } from "@/components/admin/admin-context";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { ArticleStatusBadge, PaginationControls, TableSkeleton } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  apiFetch,
  type ApiMeta,
  type ArticleListItem,
  type ArticleStatus,
  errorMessage,
  formatDate,
  formatDateTime,
  formatNumber,
  timeAgo,
} from "@/lib/api";
import {
  ARTICLE_STATUS_LABELS,
  ARTICLE_STATUS_ORDER,
  canManageArticle,
  isStaffRole,
  isWriterRole,
} from "@/lib/admin";

function AdminArticlesList() {
  const user = useAdminUser();
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status");

  const [articles, setArticles] = React.useState<ArticleListItem[]>([]);
  const [meta, setMeta] = React.useState<ApiMeta | undefined>();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [status, setStatus] = React.useState<string>(
    initialStatus && ARTICLE_STATUS_ORDER.includes(initialStatus as ArticleStatus) ? initialStatus : "ALL"
  );
  const [sort, setSort] = React.useState("created");
  const [page, setPage] = React.useState(1);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [deleting, setDeleting] = React.useState<ArticleListItem | null>(null);

  const staff = isStaffRole(user.role);
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";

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
      page: String(page),
      limit: "10",
      sort,
      scope: staff ? "admin" : "public",
    });
    if (!staff) params.set("mine", "true");
    if (debouncedQuery) params.set("q", debouncedQuery);
    if (status !== "ALL") params.set("status", status);

    apiFetch<ArticleListItem[]>(`/articles?${params.toString()}`)
      .then((payload) => {
        if (!active) return;
        setArticles(payload.data);
        setMeta(payload.meta);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load articles."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, sort, status, debouncedQuery, reloadKey, staff]);

  function reload() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  function updateStatus(value: string) {
    setLoading(true);
    setStatus(value);
    setPage(1);
  }

  function updateQuery(value: string) {
    setQuery(value);
    setLoading(true);
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await apiFetch(`/articles/${encodeURIComponent(deleting.id)}`, { method: "DELETE" });
      toast.success(`Article "${deleting.title}" deleted.`);
      if (articles.length === 1 && page > 1) {
        setPage(page - 1);
      }
      setReloadKey((key) => key + 1);
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the article."));
      throw err;
    }
  }

  const hasFilters = Boolean(debouncedQuery) || status !== "ALL";

  return (
    <div>
      <PageHeader
        title="Articles"
        description={
          staff
            ? "Manage drafts, the review queue and published stories across the newsroom."
            : "Write drafts, submit stories for review and track what you have published."
        }
        actions={
          isWriterRole(user.role) ? (
            <Button asChild>
              <Link href="/admin/articles/new">
                <Plus className="h-4 w-4" />
                New article
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm lg:flex-row lg:items-center">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Search by title, excerpt, content or tag"
            className="pl-9"
            aria-label="Search articles"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
          <Select
            value={status}
            onChange={(event) => updateStatus(event.target.value)}
            aria-label="Filter by status"
            className="min-w-[150px]"
          >
            <option value="ALL">All statuses</option>
            {ARTICLE_STATUS_ORDER.map((value) => (
              <option key={value} value={value}>
                {ARTICLE_STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
          <Select
            value={sort}
            onChange={(event) => {
              setLoading(true);
              setSort(event.target.value);
              setPage(1);
            }}
            aria-label="Sort articles"
            className="min-w-[140px]"
          >
            <option value="created">Newest first</option>
            <option value="latest">Recently published</option>
            <option value="popular">Most viewed</option>
            <option value="title">Title A–Z</option>
            <option value="oldest">Oldest first</option>
          </Select>
          <Button
            variant="outline"
            onClick={reload}
            disabled={loading}
            className="col-span-2 sm:col-span-1"
          >
            <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={7} columns={5} />
      ) : error ? (
        <ErrorState title="Articles unavailable" message={error} onRetry={reload} />
      ) : articles.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={hasFilters ? "No matching articles" : staff ? "No articles in the newsroom yet" : "You have not written any articles yet"}
          description={
            hasFilters
              ? "Try clearing the search or choosing a different status."
              : staff
                ? "Create the first story to get the newsroom started."
                : "Start a draft and submit it for editorial review when it is ready."
          }
          action={
            hasFilters ? (
              <Button
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setLoading(true);
                  updateStatus("ALL");
                }}
              >
                Clear filters
              </Button>
            ) : isWriterRole(user.role) ? (
              <Button asChild>
                <Link href="/admin/articles/new">
                  <Plus className="h-4 w-4" />
                  New article
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <Table className="min-w-[980px]">
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5">Article</TableHead>
                  {staff ? <TableHead>Author</TableHead> : null}
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Engagement</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead className="pr-5 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {articles.map((article) => {
                  const cover = article.imageUrl || article.coverImage?.url || null;
                  const manageable = canManageArticle(user.role, user.id, article);
                  const canDelete =
                    isAdmin ||
                    (article.authorId === user.id &&
                      (article.status === "DRAFT" || article.status === "REJECTED"));
                  return (
                    <TableRow key={article.id}>
                      <TableCell className="max-w-[340px] pl-5">
                        <div className="flex items-center gap-3">
                          <div className="grid h-12 w-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted">
                            {cover ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={cover}
                                alt={article.imageAlt || article.title}
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <FileText className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground" title={article.title}>
                              {article.title}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                              <span className="truncate">/{article.slug}</span>
                              {article.isFeatured ? (
                                <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500" aria-label="Featured" />
                              ) : null}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      {staff ? (
                        <TableCell>
                          <p className="text-sm text-foreground">{article.author.name}</p>
                          <p className="text-xs text-muted-foreground">@{article.author.username}</p>
                        </TableCell>
                      ) : null}
                      <TableCell>
                        <Badge variant="secondary">{article.category.name}</Badge>
                      </TableCell>
                      <TableCell>
                        <ArticleStatusBadge status={article.status} />
                      </TableCell>
                      <TableCell>
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Eye className="h-3.5 w-3.5" />
                          <span className="font-medium tabular-nums text-foreground">
                            {formatNumber(article.viewCount)}
                          </span>
                          views
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {formatNumber(article._count?.comments ?? 0)} comments
                        </p>
                      </TableCell>
                      <TableCell>
                        {article.publishedAt ? (
                          <span title={formatDateTime(article.publishedAt)} className="text-xs text-muted-foreground">
                            {formatDate(article.publishedAt)}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Not published</span>
                        )}
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Updated {timeAgo(article.updatedAt)}
                        </p>
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {manageable ? (
                            <Button variant="outline" size="sm" asChild>
                              <Link href={`/admin/articles/${article.id}/edit`}>
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </Link>
                            </Button>
                          ) : null}
                          {article.status === "PUBLISHED" ? (
                            <Button variant="ghost" size="icon-sm" asChild title="View live">
                              <Link
                                href={`/${article.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`View ${article.title} live`}
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Link>
                            </Button>
                          ) : (
                            <Button variant="ghost" size="icon-sm" asChild title="Preview">
                              <Link
                                href={`/admin/articles/${article.id}/preview`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Preview ${article.title}`}
                              >
                                <Eye className="h-4 w-4" />
                              </Link>
                            </Button>
                          )}
                          {canDelete ? (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setDeleting(article)}
                              aria-label={`Delete ${article.title}`}
                              title="Delete article"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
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
        title={deleting ? `Delete "${deleting.title}"?` : "Delete article?"}
        description="This permanently removes the article and its comments. This action cannot be undone."
        confirmLabel="Delete article"
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default function AdminArticlesPage() {
  return (
    <React.Suspense fallback={<TableSkeleton rows={7} columns={5} />}>
      <AdminArticlesList />
    </React.Suspense>
  );
}
