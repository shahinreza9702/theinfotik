"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, ArrowLeft, Hash, Loader2, Save, Sparkles, Tag as TagIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAdminUser } from "@/components/admin/admin-context";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { ErrorState } from "@/components/admin/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  apiFetch,
  errorMessage,
  slugifyClient,
  type Tag,
  validationErrors,
} from "@/lib/api";

const tagSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required.")
    .max(60, "Name must be 60 characters or fewer."),
  slug: z.string().trim().max(80, "Slug must be 80 characters or fewer."),
  description: z.string().trim().max(500, "Description must be 500 characters or fewer."),
});

type TagFormValues = z.infer<typeof tagSchema>;

interface TagFormProps {
  mode: "create" | "edit";
  tagId?: string;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-destructive" role="alert">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

export function TagForm({ mode, tagId }: TagFormProps) {
  const router = useRouter();
  const user = useAdminUser();
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [articleCount, setArticleCount] = React.useState(0);
  const [slugTouched, setSlugTouched] = React.useState(mode === "edit");

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    setError,
    formState: { errors },
  } = useForm<TagFormValues>({
    resolver: zodResolver(tagSchema),
    mode: "onTouched",
    defaultValues: { name: "", slug: "", description: "" },
  });

  const nameValue = useWatch({ control, name: "name" });
  const descriptionValue = useWatch({ control, name: "description" });

  React.useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (mode === "edit" && tagId) {
          const payload = await apiFetch<Tag>(`/tags/id/${encodeURIComponent(tagId)}`);
          if (!active) return;
          const tag = payload.data;
          reset({ name: tag.name, slug: tag.slug, description: tag.description ?? "" });
          setArticleCount(tag.articleCount ?? 0);
          setSlugTouched(true);
        } else {
          reset({ name: "", slug: "", description: "" });
          setArticleCount(0);
          setSlugTouched(false);
        }
        setLoadError("");
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setLoadError(errorMessage(err, "Could not load the tag form."));
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [mode, tagId, reset, reloadKey]);

  React.useEffect(() => {
    if (loading || mode !== "create" || slugTouched) return;
    setValue("slug", slugifyClient(nameValue ?? ""), { shouldDirty: false, shouldValidate: false });
  }, [nameValue, loading, mode, slugTouched, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    try {
      const baseBody = {
        name: values.name,
        slug: values.slug.trim() ? slugifyClient(values.slug) : undefined,
        description: values.description || null,
      };

      if (mode === "create") {
        const payload = await apiFetch<Tag>("/tags", { method: "POST", body: baseBody });
        const created = (payload.meta as { created?: boolean } | undefined)?.created !== false;
        toast.success(
          created
            ? `Tag "${payload.data.name}" created.`
            : `Tag "${payload.data.name}" already existed — opening it instead.`
        );
        router.push(`/admin/tags/${payload.data.id}/edit`);
        router.refresh();
        return;
      }

      if (!tagId) throw new Error("Missing tag id.");
      const payload = await apiFetch<Tag>(`/tags/${encodeURIComponent(tagId)}`, {
        method: "PATCH",
        body: baseBody,
      });
      const updated = payload.data;
      reset({ name: updated.name, slug: updated.slug, description: updated.description ?? "" });
      setArticleCount(updated.articleCount ?? 0);
      setSlugTouched(true);
      toast.success("Tag saved.");
    } catch (err) {
      const fieldErrors = validationErrors(err);
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field in tagSchema.shape) {
          setError(field as keyof TagFormValues, { type: "server", message });
        }
      }
      toast.error(errorMessage(err, "Could not save the tag."));
    } finally {
      setSaving(false);
    }
  });

  async function handleDelete() {
    if (!tagId) return;
    try {
      await apiFetch(`/tags/${encodeURIComponent(tagId)}`, { method: "DELETE" });
      setDeleteOpen(false);
      toast.success("Tag deleted.");
      router.push("/admin/tags");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the tag."));
      throw err;
    }
  }

  const pageTitle = mode === "create" ? "New tag" : "Edit tag";
  const pageDescription =
    mode === "create"
      ? "Create a tag to help readers discover related stories."
      : "Update tag details. Changes apply everywhere the tag is used.";
  const canDelete = mode === "edit" && ["SUPER_ADMIN", "ADMIN", "EDITOR"].includes(user.role);

  if (loading) {
    return (
      <div>
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <Skeleton className="h-8 w-40" />
            <Skeleton className="mt-2 h-4 w-72" />
          </div>
          <Skeleton className="h-10 w-28" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{pageTitle}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{pageDescription}</p>
        </div>
        <ErrorState
          title="Could not load this tag"
          message={loadError}
          onRetry={() => {
            setLoading(true);
            setReloadKey((key) => key + 1);
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-tight">
            {pageTitle}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {pageDescription}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/admin/tags">
            <ArrowLeft className="h-4 w-4" />
            All tags
          </Link>
        </Button>
      </div>

      <form onSubmit={onSubmit} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <TagIcon className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">Tag details</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Names are matched case-insensitively so duplicates are avoided.
              </p>
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <Label htmlFor="tag-name" className="mb-1.5 inline-block">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="tag-name"
                placeholder="e.g. Artificial Intelligence"
                aria-invalid={errors.name ? true : undefined}
                {...register("name")}
              />
              <FieldError message={errors.name?.message} />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <Label htmlFor="tag-slug">Slug</Label>
                <button
                  type="button"
                  onClick={() => {
                    setSlugTouched(true);
                    setValue("slug", slugifyClient(getValues("name")), {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary transition-colors hover:text-primary/80"
                >
                  <Sparkles className="h-3 w-3" />
                  Generate from name
                </button>
              </div>
              <Input
                id="tag-slug"
                placeholder="auto-generated-from-name"
                aria-invalid={errors.slug ? true : undefined}
                {...register("slug", {
                  onChange: () => {
                    setSlugTouched(true);
                  },
                })}
              />
              <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                Used in the public tag URL: /tag/&lt;slug&gt;. Leave blank to generate it automatically.
              </p>
              <FieldError message={errors.slug?.message} />
            </div>

            <div>
              <Label htmlFor="tag-description" className="mb-1.5 inline-block">
                Description
              </Label>
              <Textarea
                id="tag-description"
                rows={4}
                maxLength={500}
                placeholder="Optional context shown on the tag landing page"
                aria-invalid={errors.description ? true : undefined}
                {...register("description")}
              />
              <div className="mt-1 flex justify-end text-[11px] text-muted-foreground">
                {(descriptionValue ?? "").length}/500
              </div>
              <FieldError message={errors.description?.message} />
            </div>
          </div>
        </section>

        <aside className="space-y-6">
          {mode === "edit" ? (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="text-base font-semibold text-foreground">Usage</h2>
              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
                <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <Hash className="h-4 w-4" />
                  Articles using this tag
                </span>
                <Badge variant="secondary" className="text-sm tabular-nums">
                  {articleCount}
                </Badge>
              </div>
              <p className="mt-3 text-[11px] leading-4 text-muted-foreground">
                Deleting the tag only removes it from articles — the articles themselves are not affected.
              </p>
            </section>
          ) : (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="text-base font-semibold text-foreground">Duplicate handling</h2>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                If a tag with the same name or slug already exists, it is reused instead of creating a
                duplicate, and you are taken to that tag for editing.
              </p>
            </section>
          )}

          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <Button type="submit" className="h-11 w-full" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving
                ? mode === "create"
                  ? "Creating tag…"
                  : "Saving changes…"
                : mode === "create"
                  ? "Create tag"
                  : "Save changes"}
            </Button>
            {canDelete ? (
              <Button
                type="button"
                variant="ghost"
                className="mt-2 w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setDeleteOpen(true)}
                disabled={saving}
              >
                <Trash2 className="h-4 w-4" />
                Delete tag
              </Button>
            ) : null}
          </div>
        </aside>
      </form>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this tag?"
        description={
          articleCount > 0
            ? `This tag is attached to ${articleCount} article${articleCount === 1 ? "" : "s"}. Deleting it removes the tag from those articles but keeps the articles. This cannot be undone.`
            : "This permanently removes the tag. This action cannot be undone."
        }
        confirmLabel="Delete tag"
        onConfirm={handleDelete}
      />
    </div>
  );
}
