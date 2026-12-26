"use client";

import * as React from "react";
import Link from "next/link";
import { FolderTree, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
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
import { apiFetch, type Category, errorMessage, formatNumber } from "@/lib/api";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);
  const [deleting, setDeleting] = React.useState<Category | null>(null);

  React.useEffect(() => {
    let active = true;
    apiFetch<Category[]>("/categories?all=1")
      .then((payload) => {
        if (!active) return;
        setCategories(payload.data);
        setError("");
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(errorMessage(err, "Could not load categories."));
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
      await apiFetch(`/categories/${encodeURIComponent(deleting.id)}`, { method: "DELETE" });
      toast.success(`Category "${deleting.name}" deleted.`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the category."));
      throw err;
    }
  }

  const term = query.trim().toLowerCase();
  const filtered = term
    ? categories.filter(
        (category) =>
          category.name.toLowerCase().includes(term) ||
          category.slug.toLowerCase().includes(term) ||
          (category.description ?? "").toLowerCase().includes(term)
      )
    : categories;

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Organize articles into sections and subsections shown across the public site."
        actions={
          <Button asChild>
            <Link href="/admin/categories/new">
              <Plus className="h-4 w-4" />
              New category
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
            placeholder="Search categories by name, slug or description"
            className="pl-9"
            aria-label="Search categories"
          />
        </div>
        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <span className="px-1 text-xs text-muted-foreground">
            {term
              ? `${filtered.length} of ${categories.length} categories`
              : `${categories.length} ${categories.length === 1 ? "category" : "categories"}`}
          </span>
          <Button variant="outline" size="sm" onClick={reload} disabled={loading}>
            <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={6} columns={5} />
      ) : error ? (
        <ErrorState title="Categories unavailable" message={error} onRetry={reload} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FolderTree}
          title={term ? "No matching categories" : "No categories yet"}
          description={
            term
              ? "Try a different search term or clear the search."
              : "Create your first category so articles can be organized on the site."
          }
          action={
            term ? (
              <Button variant="outline" onClick={() => setQuery("")}>
                Clear search
              </Button>
            ) : (
              <Button asChild>
                <Link href="/admin/categories/new">
                  <Plus className="h-4 w-4" />
                  New category
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <Table className="min-w-[820px]">
            <TableHeader className="bg-muted/40">
              <TableRow className="hover:bg-transparent">
                <TableHead>Category</TableHead>
                <TableHead>Parent</TableHead>
                <TableHead>Articles</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((category) => {
                const image = category.image?.url ?? category.imageUrl;
                const count = category.articleCount ?? category._count?.articles ?? 0;
                return (
                  <TableRow key={category.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="grid h-11 w-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted">
                          {image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            <FolderTree className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">{category.name}</p>
                          <p className="mt-0.5 max-w-[280px] truncate text-xs text-muted-foreground">
                            /{category.slug}
                            {category.description ? ` · ${category.description}` : ""}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {category.parent?.name ?? (category.parentId ? "Subcategory" : "Top-level")}
                    </TableCell>
                    <TableCell className="tabular-nums">{formatNumber(count)}</TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">{category.sortOrder}</TableCell>
                    <TableCell>
                      <Badge variant={category.isActive ? "success" : "outline"}>
                        {category.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/admin/categories/${category.id}/edit`}>
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setDeleting(category)}
                          aria-label={`Delete ${category.name}`}
                          title="Delete category"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={deleting ? `Delete "${deleting.name}"?` : "Delete category?"}
        description="This permanently removes the category. Categories that still contain articles or subcategories cannot be deleted."
        confirmLabel="Delete category"
        onConfirm={handleDelete}
      />
    </div>
  );
}
