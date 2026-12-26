"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowLeft,
  FolderTree,
  Image as ImageIcon,
  Loader2,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { MediaPickerModal } from "@/components/admin/MediaPickerModal";
import { ErrorState } from "@/components/admin/States";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  apiFetch,
  type Category,
  errorMessage,
  slugifyClient,
  validationErrors,
  type MediaItem,
} from "@/lib/api";

const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name must be 80 characters or fewer."),
  slug: z.string().trim().max(120, "Slug must be 120 characters or fewer."),
  description: z.string().trim().max(1000, "Description must be 1000 characters or fewer."),
  parentId: z.string(),
  imageId: z.string(),
  isActive: z.boolean(),
  sortOrder: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{1,4}$/.test(value), "Sort order must be a whole number from 0 to 9999."),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

interface CategoryFormProps {
  mode: "create" | "edit";
  categoryId?: string;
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

export function CategoryForm({ mode, categoryId }: CategoryFormProps) {
  const router = useRouter();
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [imageUrl, setImageUrl] = React.useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [articleCount, setArticleCount] = React.useState(0);
  const [childCount, setChildCount] = React.useState(0);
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
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      parentId: "",
      imageId: "",
      isActive: true,
      sortOrder: "0",
    },
  });

  const nameValue = useWatch({ control, name: "name" });
  const descriptionValue = useWatch({ control, name: "description" });
  const imageIdValue = useWatch({ control, name: "imageId" });

  React.useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [allCategories, categoryPayload] = await Promise.all([
          apiFetch<Category[]>("/categories?all=1"),
          mode === "edit" && categoryId
            ? apiFetch<Category>(`/categories/id/${encodeURIComponent(categoryId)}`)
            : Promise.resolve(null),
        ]);
        if (!active) return;
        setCategories(allCategories.data);
        if (mode === "edit") {
          const category = categoryPayload?.data;
          if (!category) {
            setLoadError("Category not found.");
            setLoading(false);
            return;
          }
          reset({
            name: category.name,
            slug: category.slug,
            description: category.description ?? "",
            parentId: category.parentId ?? "",
            imageId: category.imageId ?? category.image?.id ?? "",
            isActive: category.isActive,
            sortOrder: String(category.sortOrder ?? 0),
          });
          setImageUrl(category.image?.url ?? category.imageUrl ?? null);
          setArticleCount(category.articleCount ?? category._count?.articles ?? 0);
          setChildCount(category._count?.children ?? 0);
          setSlugTouched(true);
        } else {
          reset({
            name: "",
            slug: "",
            description: "",
            parentId: "",
            imageId: "",
            isActive: true,
            sortOrder: "0",
          });
          setSlugTouched(false);
        }
        setLoadError("");
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setLoadError(errorMessage(err, "Could not load the category form."));
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [mode, categoryId, reset, reloadKey]);

  React.useEffect(() => {
    if (loading || mode !== "create" || slugTouched) return;
    setValue("slug", slugifyClient(nameValue ?? ""), { shouldDirty: false, shouldValidate: false });
  }, [nameValue, loading, mode, slugTouched, setValue]);

  function handlePickImage(media: MediaItem) {
    setValue("imageId", media.id, { shouldDirty: true, shouldValidate: true });
    setImageUrl(media.url);
  }

  function clearImage() {
    setValue("imageId", "", { shouldDirty: true, shouldValidate: true });
    setImageUrl(null);
  }

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    try {
      const normalizedSlug = slugifyClient(values.slug);
      const baseBody = {
        name: values.name,
        slug: normalizedSlug || undefined,
        description: values.description || null,
        parentId: values.parentId || null,
        imageId: values.imageId || null,
        isActive: values.isActive,
        sortOrder: Number.parseInt(values.sortOrder || "0", 10) || 0,
      };

      if (mode === "create") {
        const payload = await apiFetch<Category>("/categories", { method: "POST", body: baseBody });
        toast.success(`Category "${payload.data.name}" created.`);
        router.push("/admin/categories");
        router.refresh();
        return;
      }

      if (!categoryId) throw new Error("Missing category id.");
      const payload = await apiFetch<Category>(
        `/categories/${encodeURIComponent(categoryId)}`,
        { method: "PATCH", body: baseBody }
      );
      const updated = payload.data;
      reset({
        name: updated.name,
        slug: updated.slug,
        description: updated.description ?? "",
        parentId: updated.parentId ?? "",
        imageId: updated.imageId ?? updated.image?.id ?? "",
        isActive: updated.isActive,
        sortOrder: String(updated.sortOrder ?? 0),
      });
      setImageUrl(updated.image?.url ?? updated.imageUrl ?? null);
      setArticleCount(updated.articleCount ?? updated._count?.articles ?? 0);
      setChildCount(updated._count?.children ?? 0);
      setSlugTouched(true);
      toast.success("Category saved.");
    } catch (err) {
      const fieldErrors = validationErrors(err);
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field in categorySchema.shape) {
          setError(field as keyof CategoryFormValues, { type: "server", message });
        }
      }
      toast.error(errorMessage(err, "Could not save the category."));
    } finally {
      setSaving(false);
    }
  });

  async function handleDelete() {
    if (!categoryId) return;
    try {
      await apiFetch(`/categories/${encodeURIComponent(categoryId)}`, { method: "DELETE" });
      setDeleteOpen(false);
      toast.success("Category deleted.");
      router.push("/admin/categories");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the category."));
      throw err;
    }
  }

  const pageTitle = mode === "create" ? "New category" : "Edit category";
  const pageDescription =
    mode === "create"
      ? "Create a section to organize articles on the public site."
      : "Update the category details, placement and artwork.";

  if (loading) {
    return (
      <div>
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <Skeleton className="h-8 w-52" />
            <Skeleton className="mt-2 h-4 w-80" />
          </div>
          <Skeleton className="h-10 w-28" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Skeleton className="h-96 rounded-2xl" />
          <div className="space-y-6">
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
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
          title="Could not load this category"
          message={loadError}
          onRetry={() => {
            setLoading(true);
            setReloadKey((key) => key + 1);
          }}
        />
      </div>
    );
  }

  const parentOptions = categories.filter((category) => category.id !== categoryId);
  const canDelete = mode === "edit" && articleCount === 0 && childCount === 0;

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
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/admin/categories">
              <ArrowLeft className="h-4 w-4" />
              All categories
            </Link>
          </Button>
        </div>
      </div>

      <form onSubmit={onSubmit} noValidate className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                <FolderTree className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-foreground">Category details</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  The name is shown in navigation and category badges.
                </p>
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <Label htmlFor="category-name" className="mb-1.5 inline-block">
                  Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="category-name"
                  placeholder="e.g. Technology"
                  aria-invalid={errors.name ? true : undefined}
                  {...register("name")}
                />
                <FieldError message={errors.name?.message} />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <Label htmlFor="category-slug">Slug</Label>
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
                  id="category-slug"
                  placeholder="auto-generated-from-name"
                  aria-invalid={errors.slug ? true : undefined}
                  {...register("slug", {
                    onChange: () => {
                      setSlugTouched(true);
                    },
                  })}
                />
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Used in the public category URL: /category/&lt;slug&gt;. Leave blank to generate it from the name.
                </p>
                <FieldError message={errors.slug?.message} />
              </div>

              <div>
                <Label htmlFor="category-description" className="mb-1.5 inline-block">
                  Description
                </Label>
                <Textarea
                  id="category-description"
                  rows={4}
                  maxLength={1000}
                  placeholder="Tell readers what this section covers"
                  aria-invalid={errors.description ? true : undefined}
                  {...register("description")}
                />
                <div className="mt-1 flex justify-end text-[11px] text-muted-foreground">
                  {(descriptionValue ?? "").length}/1000
                </div>
                <FieldError message={errors.description?.message} />
              </div>

              <div>
                <Label htmlFor="category-parent" className="mb-1.5 inline-block">
                  Parent category
                </Label>
                <Select id="category-parent" {...register("parentId")} aria-invalid={errors.parentId ? true : undefined}>
                  <option value="">None (top-level category)</option>
                  {parentOptions.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Optional. Nest this category under another section to create a subcategory.
                </p>
                <FieldError message={errors.parentId?.message} />
              </div>
            </div>
          </section>
        </div>

        <aside className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold text-foreground">Visibility</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Inactive categories stay hidden from public navigation and listings.
            </p>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
              <div>
                <p className="text-sm font-medium text-foreground">Active</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Show this category on the public site</p>
              </div>
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-label="Category active"
                    disabled={saving}
                  />
                )}
              />
            </div>

            <div className="mt-4">
              <Label htmlFor="category-sort" className="mb-1.5 inline-block">
                Sort order
              </Label>
              <Input
                id="category-sort"
                type="number"
                min={0}
                max={9999}
                step={1}
                inputMode="numeric"
                aria-invalid={errors.sortOrder ? true : undefined}
                {...register("sortOrder")}
              />
              <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                Lower numbers appear first in navigation and category lists.
              </p>
              <FieldError message={errors.sortOrder?.message} />
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold text-foreground">Category image</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Optional artwork shown on category pages and cards.
            </p>
            {imageIdValue && imageUrl ? (
              <div className="mt-4">
                <div className="relative overflow-hidden rounded-xl border border-border bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl} alt="" className="aspect-video w-full object-cover" />
                  <button
                    type="button"
                    onClick={clearImage}
                    className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-background/90 text-foreground shadow transition-colors hover:bg-destructive hover:text-white"
                    aria-label="Remove category image"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => setPickerOpen(true)}
                  disabled={saving}
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Change image
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                disabled={saving}
                className="mt-4 flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 px-4 py-7 text-center transition-colors hover:border-primary/40 hover:bg-primary/5 disabled:opacity-60"
              >
                <span className="mb-2 grid h-10 w-10 place-items-center rounded-full bg-background text-muted-foreground shadow-sm">
                  <ImageIcon className="h-4 w-4" />
                </span>
                <span className="text-sm font-medium text-foreground">Choose an image</span>
                <span className="mt-1 text-[11px] text-muted-foreground">Pick from the media library or upload</span>
              </button>
            )}
            <FieldError message={errors.imageId?.message} />
          </section>

          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <Button type="submit" className="h-11 w-full" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving
                ? mode === "create"
                  ? "Creating category…"
                  : "Saving changes…"
                : mode === "create"
                  ? "Create category"
                  : "Save changes"}
            </Button>
            {mode === "edit" ? (
              <Button
                type="button"
                variant="ghost"
                className="mt-2 w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setDeleteOpen(true)}
                disabled={saving || !canDelete}
                title={
                  !canDelete
                    ? "Move or delete articles and subcategories before deleting this category."
                    : undefined
                }
              >
                <Trash2 className="h-4 w-4" />
                Delete category
              </Button>
            ) : null}
            {mode === "edit" && !canDelete ? (
              <p className="mt-2 text-center text-[11px] leading-4 text-muted-foreground">
                {articleCount > 0
                  ? `${articleCount} article${articleCount === 1 ? "" : "s"} still use this category.`
                  : `${childCount} subcategor${childCount === 1 ? "y uses" : "ies use"} this category.`}
              </p>
            ) : null}
          </div>
        </aside>
      </form>

      <MediaPickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={handlePickImage}
        selectedId={imageIdValue || null}
        title="Choose category image"
        description="Pick an image from the media library or upload a new one."
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this category?"
        description="This permanently removes the category. This action cannot be undone."
        confirmLabel="Delete category"
        onConfirm={handleDelete}
      />
    </div>
  );
}
