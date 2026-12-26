"use client";

import * as React from "react";
import Link from "next/link";
import { Pencil, Plus, RefreshCw, Search, Tag as TagIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAdminUser } from "@/components/admin/admin-context";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
import { TableSkeleton } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch, errorMessage, formatNumber, type Tag } from "@/lib/api";

export default function AdminTagsPage() {
  const user = useAdminUser();
  const [tags, setTags] = React.useState<Tag[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);
  const [deleting, setDeleting] = React.useState<Tag | null>(null);

  const canDelete = ["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(user.role);

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  React.useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ limit: "200" });
    if (debouncedQuery) params.set("q", debouncedQuery);
    apiFetch<Tag[]>(`/tags?${params.toString()}`)
      .then((payload) => {
        if (!active) return;
        setTags(payload.data);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load tags."));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery, reloadKey]);

  function reload() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    setLoading(true);
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await apiFetch(`/tags/${encodeURIComponent(deleting.id)}`, { method: "DELETE" });
      toast.success(`Tag "${deleting.name}" deleted.`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the tag."));
      throw err;
    }
  }

  const searching = Boolean(debouncedQuery);

  return (
    <div>
      <PageHeader
        title="Tags"
        description="Manage editorial tags used to connect related stories across the site."
        actions={
          <Button asChild>
            <Link href="/admin/tags/new">
              <Plus className="h-4 w-4" />
              New tag
            </Link>
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder="Search tags by name"
            className="pl-9"
            aria-label="Search tags"
          />
        </div>
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <span className="px-1 text-xs text-muted-foreground">
            {tags.length} {tags.length === 1 ? "tag" : "tags"}
            {searching ? " found" : ""}
          </span>
          <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
            <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} columns={4} />
      ) : error ? (
        <ErrorState title="Tags unavailable" message={error} onRetry={reload} />
      ) : tags.length === 0 ? (
        <EmptyState
          icon={TagIcon}
          title={searching ? "No matching tags" : "No tags yet"}
          description={
            searching
              ? "No tags match your search. Try a different term or clear the search."
              : "Create tags so readers can browse stories by topic."
          }
          action={
            searching ? (
              <Button variant="outline" onClick={() => handleQueryChange("")}>
                Clear search
              </Button>
            ) : (
              <Button asChild>
                <Link href="/admin/tags/new">
                  <Plus className="h-4 w-4" />
                  New tag
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <Table className="min-w-[680px]">
            <TableHeader className="bg-muted/40">
              <TableRow className="hover:bg-transparent">
                <TableHead>Tag</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Articles</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tags.map((tag) => (
                <TableRow key={tag.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <TagIcon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground">{tag.name}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">/{tag.slug}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="max-w-[320px]">
                    <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {tag.description || "—"}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className="tabular-nums">
                      {formatNumber(tag.articleCount ?? 0)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/admin/tags/${tag.id}/edit`}>
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                      </Button>
                      {canDelete ? (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setDeleting(tag)}
                          aria-label={`Delete ${tag.name}`}
                          title="Delete tag"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={deleting ? `Delete "${deleting.name}"?` : "Delete tag?"}
        description={
          deleting?.articleCount
            ? `This tag is attached to ${deleting.articleCount} article${deleting.articleCount === 1 ? "" : "s"}. Deleting it removes the tag from those articles but keeps the articles. This cannot be undone.`
            : "This permanently removes the tag. This action cannot be undone."
        }
        confirmLabel="Delete tag"
        onConfirm={handleDelete}
      />
    </div>
  );
}
