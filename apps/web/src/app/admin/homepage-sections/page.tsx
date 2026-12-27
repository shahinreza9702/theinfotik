"use client";

import * as React from "react";
import Link from "next/link";
import { FolderTree, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { PageHeader } from "@/components/admin/PageHeader";
import { EmptyState, ErrorState } from "@/components/admin/States";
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
import { TableSkeleton } from "@/components/admin/StatusBadge";
import { apiFetch, errorMessage, type HomepageSection } from "@/lib/api";

export default function AdminHomepageSectionsPage() {
  const [sections, setSections] = React.useState<HomepageSection[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);
  const [deleting, setDeleting] = React.useState<HomepageSection | null>(null);

  React.useEffect(() => {
    let active = true;
    apiFetch<HomepageSection[]>("/homepage-sections/admin")
      .then((payload) => {
        if (!active) return;
        setSections(payload.data);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load homepage sections."));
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

  async function handleDelete() {
    if (!deleting) return;
    try {
      await apiFetch(`/homepage-sections/${encodeURIComponent(deleting.id)}`, { method: "DELETE" });
      toast.success(`Section "${deleting.title}" deleted.`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the section."));
      throw err;
    }
  }

  const term = query.trim().toLowerCase();
  const filtered = term
    ? sections.filter(
        (section) =>
          section.title.toLowerCase().includes(term) ||
          section.category.name.toLowerCase().includes(term) ||
          section.category.slug.toLowerCase().includes(term)
      )
    : sections;

  const ordered = [...filtered].sort(
    (a, b) => a.displayOrder - b.displayOrder || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  return (
    <div>
      <PageHeader
        title="Homepage sections"
        description="Manage which categories appear on the public homepage, their order, layout, and article limits."
        actions={
          <Button asChild>
            <Link href="/admin/homepage-sections/new">
              <Plus className="h-4 w-4" />
              New section
            </Link>
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-border bg-card p-3 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search sections by title or category"
            className="pl-9"
            aria-label="Search homepage sections"
          />
        </div>
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <span className="px-1 text-xs text-muted-foreground">
            {term
              ? `${filtered.length} of ${sections.length} sections`
              : `${sections.length} ${sections.length === 1 ? "section" : "sections"}`}
          </span>
          <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
            <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} columns={6} />
      ) : error ? (
        <ErrorState title="Homepage sections unavailable" message={error} onRetry={reload} />
      ) : ordered.length === 0 ? (
        <EmptyState
          icon={FolderTree}
          title={term ? "No matching sections" : "No homepage sections yet"}
          description={
            term
              ? "Try a different search term or clear the search."
              : "Create your first section to feature a category on the homepage."
          }
          action={
            term ? (
              <Button variant="outline" onClick={() => setQuery("")}>
                Clear search
              </Button>
            ) : (
              <Button asChild>
                <Link href="/admin/homepage-sections/new">
                  <Plus className="h-4 w-4" />
                  New section
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <Table className="min-w-[860px]">
            <TableHeader className="bg-muted/40">
              <TableRow className="hover:bg-transparent">
                <TableHead>Section</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Layout</TableHead>
                <TableHead className="text-center">Limit</TableHead>
                <TableHead className="text-center">Order</TableHead>
                <TableHead className="text-center">Active</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordered.map((section) => (
                <TableRow key={section.id}>
                  <TableCell>
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{section.title}</p>
                      <p className="mt-0.5 max-w-[260px] truncate text-xs text-muted-foreground">
                        /admin/homepage-sections/{section.id}/edit
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {section.category.name}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {section.contentType === "VIDEO" ? "Video" : section.contentType === "ARTICLE" ? "Article" : "Mixed"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground capitalize">
                    {section.layoutStyle}
                  </TableCell>
                  <TableCell className="tabular-nums text-center text-sm text-muted-foreground">
                    {section.articleLimit}
                  </TableCell>
                  <TableCell className="tabular-nums text-center text-sm text-muted-foreground">
                    {section.displayOrder}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={section.isActive ? "success" : "outline"}>
                      {section.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/admin/homepage-sections/${section.id}/edit`}>
                          <FolderTree className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setDeleting(section)}
                        aria-label={`Delete ${section.title}`}
                        title="Delete section"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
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
        title={deleting ? `Delete "${deleting.title}"?` : "Delete section?"}
        description="This permanently removes the homepage section. Articles and categories are not affected."
        confirmLabel="Delete section"
        onConfirm={handleDelete}
      />
    </div>
  );
}
