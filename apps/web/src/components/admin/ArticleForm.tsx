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
  ExternalLink,
  Loader2,
  Save,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useAdminUser } from "@/components/admin/admin-context";
import { ArticleCoverImagePanel } from "@/components/admin/ArticleCoverImagePanel";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { ErrorState } from "@/components/admin/States";
import { ArticleStatusBadge } from "@/components/admin/StatusBadge";
import { TagSelector, type SelectedTag } from "@/components/admin/TagSelector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  apiFetch,
  type ArticleDetail,
  type ArticleStatus,
  type Category,
  errorMessage,
  formatDateTime,
  slugifyClient,
  validationErrors,
} from "@/lib/api";
import {
  ensureImageMediaIds,
  getSelectedArticleImage,
  updateImageInHtml,
} from "@/lib/article-images";
import {
  ARTICLE_STATUS_LABELS,
  availableArticleTransitions,
  isStaffRole,
  transitionActionLabel,
} from "@/lib/admin";
import { cn } from "@/lib/utils";

const articleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(200, "Title must be 200 characters or fewer."),
  slug: z.string().trim().max(150, "Slug must be 150 characters or fewer."),
  excerpt: z.string().trim().max(600, "Excerpt must be 600 characters or fewer."),
  categoryId: z.string().min(1, "Choose a category."),
  content: z
    .string()
    .refine(
      (html) =>
        html
          .replace(/<[^>]*>/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .trim().length >= 10,
      "Write at least 10 characters of article content."
    ),
  seoTitle: z.string().trim().max(120, "SEO title must be 120 characters or fewer."),
  seoDescription: z.string().trim().max(220, "SEO description must be 220 characters or fewer."),
  canonicalUrl: z
    .string()
    .trim()
    .max(500, "Canonical URL is too long.")
    .refine((value) => {
      if (!value) return true;
      try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    }, "Enter a valid http(s) URL or leave this blank."),
  tags: z.array(z.object({ id: z.string(), name: z.string(), slug: z.string().optional() })),
  isFeatured: z.boolean(),
});

type ArticleFormValues = z.infer<typeof articleSchema>;

interface ArticleMeta {
  authorId: string;
  slug: string;
  status: ArticleStatus;
  publishedAt: string | null;
  updatedAt: string;
}

interface ArticleFormProps {
  mode: "create" | "edit";
  articleId?: string;
}

const CREATE_STATUS_OPTIONS: ArticleStatus[] = [
  "DRAFT",
  "PENDING_REVIEW",
  "APPROVED",
  "PUBLISHED",
];

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-destructive" role="alert">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function FormSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6", className)}>
      <div className="mb-5">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {description ? (
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function ArticleForm({ mode, articleId }: ArticleFormProps) {
  const router = useRouter();
  const user = useAdminUser();

  const [categories, setCategories] = React.useState<Category[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);
  const [saving, setSaving] = React.useState(false);
  const [articleMeta, setArticleMeta] = React.useState<ArticleMeta | null>(null);
  const [articleStatus, setArticleStatus] = React.useState<ArticleStatus>("DRAFT");
  const [statusBusy, setStatusBusy] = React.useState<ArticleStatus | null>(null);
  const [createStatus, setCreateStatus] = React.useState<ArticleStatus>("DRAFT");
  const [coverImageId, setCoverImageId] = React.useState<string | null>(null);
  const [selectedImageId, setSelectedImageId] = React.useState<string | null>(null);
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
  } = useForm<ArticleFormValues>({
    resolver: zodResolver(articleSchema),
    mode: "onTouched",
    defaultValues: {
      title: "",
      slug: "",
      excerpt: "",
      categoryId: "",
      content: "",
      seoTitle: "",
      seoDescription: "",
      canonicalUrl: "",
      tags: [],
      isFeatured: false,
    },
  });

  const titleValue = useWatch({ control, name: "title" });
  const contentValue = useWatch({ control, name: "content" });
  const excerptValue = useWatch({ control, name: "excerpt" });

  const selectedImage = React.useMemo(
    () => getSelectedArticleImage(contentValue ?? "", selectedImageId),
    [contentValue, selectedImageId]
  );

  React.useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError("");
      try {
        const [categoryPayload, articlePayload] = await Promise.all([
          apiFetch<Category[]>("/categories?all=1"),
          mode === "edit" && articleId
            ? apiFetch<ArticleDetail>(`/articles/id/${encodeURIComponent(articleId)}`)
            : Promise.resolve(null),
        ]);
        if (!active) return;

        setCategories(categoryPayload.data);
        if (mode === "edit") {
          const article = articlePayload?.data;
          if (!article) {
            setLoadError("Article not found.");
            setLoading(false);
            return;
          }
          const normalizedContent = ensureImageMediaIds(article.content || "");
          reset({
            title: article.title,
            slug: article.slug,
            excerpt: article.excerpt ?? "",
            categoryId: article.categoryId,
            content: normalizedContent,
            seoTitle: article.seoTitle ?? "",
            seoDescription: article.seoDescription ?? "",
            canonicalUrl: article.canonicalUrl ?? "",
            tags: article.tags.map((tag) => ({ id: tag.id, name: tag.name, slug: tag.slug })),
            isFeatured: Boolean(article.isFeatured),
          });
          setCoverImageId(article.coverImage?.id ?? null);
          setArticleStatus(article.status);
          setArticleMeta({
            authorId: article.authorId,
            slug: article.slug,
            status: article.status,
            publishedAt: article.publishedAt,
            updatedAt: article.updatedAt,
          });
          setSlugTouched(true);
          setSelectedImageId(null);
          setLoading(false);
          return;
        }

        reset({
          title: "",
          slug: "",
          excerpt: "",
          categoryId: "",
          content: "",
          seoTitle: "",
          seoDescription: "",
          canonicalUrl: "",
          tags: [],
          isFeatured: false,
        });
        setCoverImageId(null);
        setSelectedImageId(null);
        setCreateStatus("DRAFT");
        setSlugTouched(false);
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setLoadError(errorMessage(err, "Could not load the article editor."));
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [mode, articleId, reset, reloadKey]);

  // Keep the slug in sync with the title until the user edits it manually.
  React.useEffect(() => {
    if (loading || mode !== "create" || slugTouched) return;
    setValue("slug", slugifyClient(titleValue ?? ""), {
      shouldDirty: false,
      shouldValidate: false,
    });
  }, [titleValue, loading, mode, slugTouched, setValue]);

  const createStatusOptions = React.useMemo<ArticleStatus[]>(
    () => (isStaffRole(user.role) ? CREATE_STATUS_OPTIONS : ["DRAFT", "PENDING_REVIEW"]),
    [user.role]
  );

  const transitions = React.useMemo<ArticleStatus[]>(() => {
    if (mode !== "edit" || !articleMeta) return [];
    return availableArticleTransitions(
      user.role,
      articleStatus,
      user.id === articleMeta.authorId
    );
  }, [mode, articleMeta, user.role, user.id, articleStatus]);

  function handleSelectImage(id: string | null) {
    setSelectedImageId(id);
  }

  function handleAltChange(alt: string) {
    if (!selectedImageId) return;
    setValue("content", updateImageInHtml(getValues("content"), selectedImageId, { alt }), {
      shouldDirty: true,
      shouldValidate: false,
    });
  }

  function handleCaptionChange(caption: string) {
    if (!selectedImageId) return;
    setValue("content", updateImageInHtml(getValues("content"), selectedImageId, { caption }), {
      shouldDirty: true,
      shouldValidate: false,
    });
  }

  function handleCoverChange(checked: boolean) {
    if (!selectedImage) {
      setCoverImageId(null);
      return;
    }
    if (checked && !selectedImage.persisted) {
      toast.error("Only images uploaded to the media library can be used as the cover.");
      return;
    }
    setCoverImageId(checked ? selectedImage.id : null);
  }

  async function transitionStatus(next: ArticleStatus) {
    if (!articleId || statusBusy) return;
    setStatusBusy(next);
    try {
      const payload = await apiFetch<ArticleDetail>(
        `/articles/${encodeURIComponent(articleId)}/status`,
        { method: "PATCH", body: { status: next } }
      );
      const updated = payload.data;
      setArticleStatus(updated.status);
      setArticleMeta((previous) =>
        previous
          ? {
              ...previous,
              status: updated.status,
              publishedAt: updated.publishedAt,
              updatedAt: updated.updatedAt,
              slug: updated.slug,
            }
          : previous
      );
      toast.success(`Status changed to ${ARTICLE_STATUS_LABELS[updated.status]}.`);
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the article status."));
    } finally {
      setStatusBusy(null);
    }
  }

  const onSubmit = handleSubmit(
    async (values) => {
      setSaving(true);
      try {
        const normalizedSlug = slugifyClient(values.slug);
        const basePayload = {
          title: values.title,
          excerpt: values.excerpt || null,
          content: values.content,
          categoryId: values.categoryId,
          coverImageId,
          tags: values.tags.map((tag) => tag.id),
          seoTitle: values.seoTitle || null,
          seoDescription: values.seoDescription || null,
          canonicalUrl: values.canonicalUrl || null,
          isFeatured: values.isFeatured,
        };

        if (mode === "create") {
          const payload = await apiFetch<ArticleDetail>("/articles", {
            method: "POST",
            body: {
              ...basePayload,
              slug: normalizedSlug || undefined,
              status: createStatus,
            },
          });
          toast.success("Article created.");
          router.push(`/admin/articles/${payload.data.id}/edit`);
          router.refresh();
          return;
        }

        if (!articleId) throw new Error("Missing article id.");
        const payload = await apiFetch<ArticleDetail>(
          `/articles/${encodeURIComponent(articleId)}`,
          {
            method: "PATCH",
            body: {
              ...basePayload,
              slug: normalizedSlug || undefined,
            },
          }
        );
        const updated = payload.data;
        const updatedContent = ensureImageMediaIds(updated.content || "");
        reset({
          title: updated.title,
          slug: updated.slug,
          excerpt: updated.excerpt ?? "",
          categoryId: updated.categoryId,
          content: updatedContent,
          seoTitle: updated.seoTitle ?? "",
          seoDescription: updated.seoDescription ?? "",
          canonicalUrl: updated.canonicalUrl ?? "",
          tags: updated.tags.map((tag) => ({ id: tag.id, name: tag.name, slug: tag.slug })),
          isFeatured: Boolean(updated.isFeatured),
        });
        setCoverImageId(updated.coverImage?.id ?? null);
        setArticleStatus(updated.status);
        setArticleMeta({
          authorId: updated.authorId,
          slug: updated.slug,
          status: updated.status,
          publishedAt: updated.publishedAt,
          updatedAt: updated.updatedAt,
        });
        if (selectedImageId && !getSelectedArticleImage(updatedContent, selectedImageId)) {
          setSelectedImageId(null);
        }
        setSlugTouched(true);
        toast.success("Changes saved.");
      } catch (err) {
        const fieldErrors = validationErrors(err);
        const entries = Object.entries(fieldErrors);
        if (entries.length > 0) {
          for (const [field, message] of entries) {
            setError(field as keyof ArticleFormValues, { type: "server", message });
          }
        }
        toast.error(errorMessage(err, "Could not save the article."));
      } finally {
        setSaving(false);
      }
    },
    () => {
      toast.error("Please fix the highlighted fields before saving.");
    }
  );

  const pageTitle = mode === "create" ? "Create article" : "Edit article";
  const pageDescription =
    mode === "create"
      ? "Write, illustrate and submit a story for the newsroom."
      : "Update the story, images and publishing details.";

  const headerActions = (
    <>
      <Button variant="outline" asChild>
        <Link href="/admin/articles">
          <ArrowLeft className="h-4 w-4" />
          All articles
        </Link>
      </Button>
      {mode === "edit" && articleId ? (
        <Button variant="outline" asChild>
          <Link href={`/admin/articles/${articleId}/preview`} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" />
            Preview
          </Link>
        </Button>
      ) : null}
    </>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Skeleton className="h-8 w-56" />
            <Skeleton className="mt-2 h-4 w-80" />
          </div>
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-[520px] rounded-2xl" />
            <Skeleton className="h-52 rounded-2xl" />
          </div>
          <div className="space-y-6">
            <Skeleton className="h-44 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">{pageTitle}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{pageDescription}</p>
        </div>
        <ErrorState
          title={mode === "edit" ? "Could not load this article" : "Could not load the editor"}
          message={loadError}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[28px] sm:leading-tight">
            {pageTitle}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{pageDescription}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">{headerActions}</div>
      </div>

      <form onSubmit={onSubmit} noValidate className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <FormSection
            title="Story details"
            description="Start with a clear headline, slug and summary for listings."
          >
            <div className="space-y-5">
              <div>
                <Label htmlFor="title" className="mb-1.5 inline-block">
                  Title <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="title"
                  placeholder="Enter the article headline"
                  className="h-12 text-base font-medium"
                  aria-invalid={errors.title ? true : undefined}
                  {...register("title")}
                />
                <FieldError message={errors.title?.message} />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <Label htmlFor="slug">Slug</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setSlugTouched(true);
                      setValue("slug", slugifyClient(getValues("title")), {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary transition-colors hover:text-primary/80"
                  >
                    <Sparkles className="h-3 w-3" />
                    Generate from title
                  </button>
                </div>
                <Input
                  id="slug"
                  placeholder="auto-generated-from-title"
                  aria-invalid={errors.slug ? true : undefined}
                  {...register("slug", {
                    onChange: () => {
                      setSlugTouched(true);
                    },
                  })}
                />
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Used in the public URL. Lowercase letters, numbers and hyphens work best.
                </p>
                <FieldError message={errors.slug?.message} />
              </div>

              <div>
                <Label htmlFor="excerpt" className="mb-1.5 inline-block">
                  Excerpt
                </Label>
                <Textarea
                  id="excerpt"
                  rows={3}
                  maxLength={600}
                  placeholder="Short summary shown on article cards and in search results"
                  aria-invalid={errors.excerpt ? true : undefined}
                  {...register("excerpt")}
                />
                <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span>Leave blank to generate an excerpt from the content.</span>
                  <span>{(excerptValue ?? "").length}/600</span>
                </div>
                <FieldError message={errors.excerpt?.message} />
              </div>

              <div>
                <Label htmlFor="categoryId" className="mb-1.5 inline-block">
                  Category <span className="text-destructive">*</span>
                </Label>
                <Select
                  id="categoryId"
                  aria-invalid={errors.categoryId ? true : undefined}
                  {...register("categoryId")}
                >
                  <option value="">Select a category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                      {category.isActive === false ? " (inactive)" : ""}
                    </option>
                  ))}
                </Select>
                <FieldError message={errors.categoryId?.message} />
              </div>
            </div>
          </FormSection>

          <FormSection
            title="Article content"
            description="Use the toolbar to format text or insert images. Images are stored with the article."
          >
            <Controller
              control={control}
              name="content"
              render={({ field }) => (
                <RichTextEditor
                  value={field.value}
                  onChange={field.onChange}
                  selectedImageId={selectedImageId}
                  onSelectImage={handleSelectImage}
                  error={Boolean(errors.content)}
                  disabled={saving}
                  aria-label="Article content"
                />
              )}
            />
            <FieldError message={errors.content?.message} />
          </FormSection>

          <FormSection
            title="Search appearance"
            description="Optional metadata for search engines and canonical attribution."
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="seoTitle" className="mb-1.5 inline-block">
                  SEO title
                </Label>
                <Input
                  id="seoTitle"
                  maxLength={120}
                  placeholder="Defaults to the article title"
                  aria-invalid={errors.seoTitle ? true : undefined}
                  {...register("seoTitle")}
                />
                <FieldError message={errors.seoTitle?.message} />
              </div>
              <div>
                <Label htmlFor="seoDescription" className="mb-1.5 inline-block">
                  SEO description
                </Label>
                <Input
                  id="seoDescription"
                  maxLength={220}
                  placeholder="Defaults to the excerpt"
                  aria-invalid={errors.seoDescription ? true : undefined}
                  {...register("seoDescription")}
                />
                <FieldError message={errors.seoDescription?.message} />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="canonicalUrl" className="mb-1.5 inline-block">
                  Canonical URL
                </Label>
                <Input
                  id="canonicalUrl"
                  placeholder="https://example.com/original-article"
                  aria-invalid={errors.canonicalUrl ? true : undefined}
                  {...register("canonicalUrl")}
                />
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Only set this when the story was first published elsewhere.
                </p>
                <FieldError message={errors.canonicalUrl?.message} />
              </div>
            </div>
          </FormSection>
        </div>

        <aside className="min-w-0 space-y-6">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold text-foreground">Publishing</h2>
            {mode === "create" ? (
              <>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Choose how the new story enters the editorial workflow.
                </p>
                <div className="mt-4">
                  <Label htmlFor="create-status" className="mb-1.5 inline-block">
                    Status
                  </Label>
                  <Select
                    id="create-status"
                    value={createStatus}
                    onChange={(event) => setCreateStatus(event.target.value as ArticleStatus)}
                    disabled={saving}
                  >
                    {createStatusOptions.map((status) => (
                      <option key={status} value={status}>
                        {ARTICLE_STATUS_LABELS[status]}
                      </option>
                    ))}
                  </Select>
                  <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                    {isStaffRole(user.role)
                      ? "Publishing now makes the article live immediately."
                      : "Authors can save drafts or submit them for editorial review."}
                  </p>
                </div>
              </>
            ) : (
              <>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Status updates are separate from content edits and are recorded in the audit log.
                </p>
                <div className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-border bg-background p-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      Current status
                    </p>
                    <div className="mt-1.5">
                      <ArticleStatusBadge status={articleStatus} />
                    </div>
                  </div>
                  {articleMeta ? (
                    <p className="text-right text-[11px] leading-4 text-muted-foreground">
                      Last saved
                      <br />
                      <span className="font-medium text-foreground">
                        {formatDateTime(articleMeta.updatedAt)}
                      </span>
                    </p>
                  ) : null}
                </div>

                {transitions.length > 0 ? (
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">Available actions</p>
                    <div className="flex flex-wrap gap-2">
                      {transitions.map((next) => (
                        <Button
                          key={next}
                          type="button"
                          size="sm"
                          variant={
                            next === "PUBLISHED" || next === "APPROVED"
                              ? "default"
                              : next === "REJECTED" || next === "ARCHIVED"
                                ? "outline"
                                : "secondary"
                          }
                          disabled={saving || statusBusy !== null}
                          onClick={() => void transitionStatus(next)}
                        >
                          {statusBusy === next ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : next === "PENDING_REVIEW" ? (
                            <Send className="h-3.5 w-3.5" />
                          ) : null}
                          {transitionActionLabel(articleStatus, next)}
                        </Button>
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] leading-4 text-muted-foreground">
                      Status actions apply immediately.
                    </p>
                  </div>
                ) : (
                  <p className="mt-4 rounded-lg bg-muted/50 px-3 py-2 text-[11px] leading-4 text-muted-foreground">
                    No status transitions are available for your role at this stage.
                  </p>
                )}
              </>
            )}

            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3 text-sm transition-colors hover:border-primary/40">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                {...register("isFeatured")}
              />
              <span className="min-w-0">
                <strong className="block text-sm font-medium text-foreground">Featured article</strong>
                <small className="mt-0.5 block text-xs leading-4 text-muted-foreground">
                  Highlight this story in featured sections and homepage placements.
                </small>
              </span>
            </label>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-base font-semibold text-foreground">Tags</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Search existing tags or create a new one. Duplicates are ignored regardless of case.
            </p>
            <div className="mt-4">
              <Controller
                control={control}
                name="tags"
                render={({ field }) => (
                  <TagSelector
                    value={field.value as SelectedTag[]}
                    onChange={field.onChange}
                    disabled={saving}
                    error={Boolean(errors.tags)}
                  />
                )}
              />
            </div>
            <FieldError message={errors.tags?.message} />
          </section>

          <ArticleCoverImagePanel
            image={selectedImage}
            coverImageId={coverImageId}
            onAltChange={handleAltChange}
            onCaptionChange={handleCaptionChange}
            onCoverChange={handleCoverChange}
            disabled={saving}
          />

          <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
            <Button type="submit" className="h-11 w-full" disabled={saving || statusBusy !== null}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {saving
                ? mode === "create"
                  ? "Creating article…"
                  : "Saving changes…"
                : mode === "create"
                  ? "Create article"
                  : "Save changes"}
            </Button>
            <p className="mt-2 text-center text-[11px] leading-4 text-muted-foreground">
              {mode === "create"
                ? "The article is saved to the database before any status change."
                : "Content, image settings and publishing options are saved together."}
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
