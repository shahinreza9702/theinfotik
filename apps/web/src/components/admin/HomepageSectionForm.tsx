"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowLeft,
  FolderTree,
  Loader2,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ErrorState } from "@/components/admin/States";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  apiFetch,
  errorMessage,
  type Category,
  type HomepageSection,
  validationErrors,
} from "@/lib/api";

const homepageSectionSchema = z.object({
  categoryId: z.string().min(1, "Choose a category."),
  title: z.string().trim().min(1, "Title is required.").max(120, "Title must be 120 characters or fewer."),
  isActive: z.boolean(),
  displayOrder: z.string().trim().refine((value) => value === "" || /^\d{1,4}$/.test(value), {
    message: "Display order must be a whole number from 0 to 9999.",
  }),
  articleLimit: z.string().trim().refine((value) => value === "" || /^\d{1,3}$/.test(value), {
    message: "Article limit must be a whole number from 1 to 999.",
  }),
  layoutStyle: z.enum(["grid", "list", "lead"]),
  contentType: z.enum(["ARTICLE", "VIDEO"]).optional(),
});

type HomepageSectionFormValues = z.infer<typeof homepageSectionSchema>;

interface HomepageSectionFormProps {
  mode: "create" | "edit";
  sectionId?: string;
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

export function HomepageSectionForm({ mode, sectionId }: HomepageSectionFormProps) {
  const router = useRouter();
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<HomepageSectionFormValues>({
    resolver: zodResolver(homepageSectionSchema),
    mode: "onTouched",
    defaultValues: {
      categoryId: "",
      title: "",
      isActive: true,
      displayOrder: "0",
      articleLimit: "6",
      layoutStyle: "grid",
      contentType: undefined,
    },
  });

  React.useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [categoriesPayload, sectionPayload] = await Promise.all([
          apiFetch<Category[]>("/categories?all=1"),
          mode === "edit" && sectionId
            ? apiFetch<HomepageSection>(`/homepage-sections/${encodeURIComponent(sectionId)}`)
            : Promise.resolve(null),
        ]);
        if (!active) return;
        setCategories(categoriesPayload.data);
        if (mode === "edit") {
          const section = sectionPayload?.data;
          if (!section) {
            setLoadError("Section not found.");
            setLoading(false);
            return;
          }
          reset({
            categoryId: section.categoryId,
            title: section.title,
            isActive: section.isActive,
            displayOrder: String(section.displayOrder ?? 0),
            articleLimit: String(section.articleLimit ?? 6),
            layoutStyle: section.layoutStyle,
            contentType: section.contentType ?? undefined,
          });
        } else {
          reset({
            categoryId: "",
            title: "",
            isActive: true,
            displayOrder: "0",
            articleLimit: "6",
            layoutStyle: "grid",
            contentType: undefined,
          });
        }
        setLoadError("");
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setLoadError(errorMessage(err, "Could not load the section form."));
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [mode, sectionId, reset, reloadKey]);

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    try {
      const body = {
        categoryId: values.categoryId,
        title: values.title,
        isActive: values.isActive,
        displayOrder: Number.parseInt(values.displayOrder || "0", 10) || 0,
        articleLimit: Number.parseInt(values.articleLimit || "6", 10) || 6,
        layoutStyle: values.layoutStyle,
        contentType: values.contentType ?? null,
      };

      if (mode === "create") {
        const payload = await apiFetch<HomepageSection>("/homepage-sections", { method: "POST", body });
        toast.success(`Section "${payload.data.title}" created.`);
        router.push("/admin/homepage-sections");
        router.refresh();
        return;
      }

      if (!sectionId) throw new Error("Missing section id.");
      const payload = await apiFetch<HomepageSection>(
        `/homepage-sections/${encodeURIComponent(sectionId)}`,
        { method: "PATCH", body }
      );
      reset({
        categoryId: payload.data.categoryId,
        title: payload.data.title,
        isActive: payload.data.isActive,
        displayOrder: String(payload.data.displayOrder ?? 0),
        articleLimit: String(payload.data.articleLimit ?? 6),
        layoutStyle: payload.data.layoutStyle,
        contentType: payload.data.contentType ?? undefined,
      });
      toast.success("Section saved.");
    } catch (err) {
      const fieldErrors = validationErrors(err);
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (field in homepageSectionSchema.shape) {
          setError(field as keyof HomepageSectionFormValues, { type: "server", message });
        }
      }
      toast.error(errorMessage(err, "Could not save the section."));
    } finally {
      setSaving(false);
    }
  });

  async function handleDelete() {
    if (!sectionId) return;
    try {
      await apiFetch(`/homepage-sections/${encodeURIComponent(sectionId)}`, { method: "DELETE" });
      setDeleteOpen(false);
      toast.success("Section deleted.");
      router.push("/admin/homepage-sections");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete the section."));
      throw err;
    }
  }

  const pageTitle = mode === "create" ? "New homepage section" : "Edit homepage section";
  const pageDescription =
    mode === "create"
      ? "Create a section to feature a category on the public homepage."
      : "Update the section title, category, layout and visibility.";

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
          title="Could not load this section"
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
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/admin/homepage-sections">
              <ArrowLeft className="h-4 w-4" />
              All sections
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
                <h2 className="text-base font-semibold text-foreground">Section details</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  The section heading appears on the public homepage above its articles.
                </p>
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <Label htmlFor="section-category" className="mb-1.5 inline-block">
                  Category <span className="text-destructive">*</span>
                </Label>
                <Select id="section-category" {...register("categoryId")} aria-invalid={errors.categoryId ? true : undefined}>
                  <option value="">Select a category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </Select>
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  The category whose published articles appear in this section.
                </p>
                <FieldError message={errors.categoryId?.message} />
              </div>

              <div>
                <Label htmlFor="section-title" className="mb-1.5 inline-block">
                  Section title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="section-title"
                  placeholder="e.g. Technology stories"
                  aria-invalid={errors.title ? true : undefined}
                  {...register("title")}
                />
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Custom heading shown instead of the category name on the homepage.
                </p>
                <FieldError message={errors.title?.message} />
              </div>

              <div>
                <Label htmlFor="section-layout" className="mb-1.5 inline-block">
                  Layout style
                </Label>
                <Select id="section-layout" {...register("layoutStyle")}>
                  <option value="grid">Grid</option>
                  <option value="list">List</option>
                  <option value="lead">Lead story</option>
                </Select>
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Grid shows multiple cards; list shows a compact row; lead shows one large story plus supporting items.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="section-article-limit" className="mb-1.5 inline-block">
                    Article limit
                  </Label>
                  <Input
                    id="section-article-limit"
                    type="number"
                    min={1}
                    max={999}
                    step={1}
                    inputMode="numeric"
                    aria-invalid={errors.articleLimit ? true : undefined}
                    {...register("articleLimit")}
                  />
                  <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                    Maximum number of articles to display in this section.
                  </p>
                  <FieldError message={errors.articleLimit?.message} />
                </div>
                <div>
                  <Label htmlFor="section-display-order" className="mb-1.5 inline-block">
                    Display order
                  </Label>
                  <Input
                    id="section-display-order"
                    type="number"
                    min={0}
                    max={9999}
                    step={1}
                    inputMode="numeric"
                    aria-invalid={errors.displayOrder ? true : undefined}
                    {...register("displayOrder")}
                  />
                  <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                    Lower numbers appear earlier on the homepage.
                  </p>
                  <FieldError message={errors.displayOrder?.message} />
                </div>
              </div>

              <div>
                <Label htmlFor="section-content-type" className="mb-1.5 inline-block">
                  Content type
                </Label>
                <Select id="section-content-type" {...register("contentType")}>
                  <option value="ARTICLE">Article</option>
                  <option value="VIDEO">Video</option>
                </Select>
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Restrict this section to articles or videos. Defaults to article when left unset.
                </p>
              </div>
            </div>
          </section>
        </div>

        <aside className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold text-foreground">Visibility</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Inactive sections stay hidden from the public homepage.
            </p>
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
              <div>
                <p className="text-sm font-medium text-foreground">Active</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Show this section on the public site</p>
              </div>
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    aria-label="Section active"
                    disabled={saving}
                  />
                )}
              />
            </div>
          </section>

          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <Button type="submit" className="h-11 w-full" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving
                ? mode === "create"
                  ? "Creating section…"
                  : "Saving changes…"
                : mode === "create"
                  ? "Create section"
                  : "Save changes"}
            </Button>
            {mode === "edit" ? (
              <Button
                type="button"
                variant="ghost"
                className="mt-2 w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setDeleteOpen(true)}
                disabled={saving}
              >
                <Trash2 className="h-4 w-4" />
                Delete section
              </Button>
            ) : null}
          </div>
        </aside>
      </form>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this section?"
        description="This permanently removes the homepage section. This action cannot be undone."
        confirmLabel="Delete section"
        onConfirm={handleDelete}
      />
    </div>
  );
}
