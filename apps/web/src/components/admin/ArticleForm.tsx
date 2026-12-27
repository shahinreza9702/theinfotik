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
  type CoverImage,
  type MediaItem,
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
  isHero: z.boolean(),
  isMagazine: z.boolean(),
  contentType: z.enum(["ARTICLE", "VIDEO"]),
  videoUrl: z.string().trim().max(500).nullable().optional(),
  videoProvider: z.string().trim().max(50).nullable().optional(),
  videoDuration: z.number().int().nonnegative().nullable().optional(),
  videoTranscript: z.string().trim().max(10_000).nullable().optional(),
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
  const [coverImage, setCoverImage] = React.useState<CoverImage | null>(null);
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
      isHero: false,
      isMagazine: false,
      contentType: "ARTICLE",
      videoUrl: "",
      videoProvider: "",
      videoDuration: null,
      videoTranscript: "",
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
            isHero: Boolean(article.isHero),
            isMagazine: Boolean(article.isMagazine),
            contentType: article.contentType === "VIDEO" ? "VIDEO" : "ARTICLE",
            videoUrl: article.videoUrl ?? "",
            videoProvider: article.videoProvider ?? "",
            videoDuration: article.videoDuration ?? null,
            videoTranscript: article.videoTranscript ?? "",
          });
          setCoverImageId(article.coverImage?.id ?? null);
          setCoverImage(article.coverImage ?? null);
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
          isHero: false,
          isMagazine: false,
          contentType: "ARTICLE",
          videoUrl: "",
          videoProvider: "",
          videoDuration: null,
          videoTranscript: "",
        });
        setCoverImageId(null);
        setCoverImage(null);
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
      setCoverImage(null);
      return;
    }
    if (checked && !selectedImage.persisted) {
      toast.error("Only images uploaded to the media library can be used as the cover.");
      return;
    }
    if (!checked) {
      setCoverImageId(null);
      setCoverImage(null);
      return;
    }
    setCoverImageId(selectedImage.id);
    setCoverImage({
      id: selectedImage.id,
      url: selectedImage.src,
      alt: selectedImage.alt,
      altText: selectedImage.alt || null,
      width: null,
      height: null,
    });
  }

  function handleCoverSelect(media: MediaItem) {
    setCoverImageId(media.id);
    setCoverImage({
      id: media.id,
      url: media.url,
      alt: media.altText || media.fileName,
      altText: media.altText ?? null,
      width: media.width ?? null,
      height: media.height ?? null,
      fileName: media.fileName,
      mimeType: media.mimeType,
      size: media.size,
    });
  }

  function handleCoverClear() {
    setCoverImageId(null);
    setCoverImage(null);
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
          isHero: values.isHero,
          isMagazine: values.isMagazine,
          contentType: values.contentType,
          heroOrder: null,
          featuredOrder: null,
          magazineOrder: null,
          videoUrl: values.contentType === "VIDEO" ? (values.videoUrl || null) : null,
          videoProvider: values.contentType === "VIDEO" ? (values.videoProvider || null) : null,
          videoDuration: values.contentType === "VIDEO" ? values.videoDuration : null,
          videoTranscript: values.contentType === "VIDEO" ? (values.videoTranscript || null) : null,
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
          isHero: Boolean(updated.isHero),
          isMagazine: Boolean(updated.isMagazine),
          contentType: updated.contentType === "VIDEO" ? "VIDEO" : "ARTICLE",
          videoUrl: updated.videoUrl ?? "",
          videoProvider: updated.videoProvider ?? "",
          videoDuration: updated.videoDuration ?? null,
          videoTranscript: updated.videoTranscript ?? "",
        });
        setCoverImageId(updated.coverImage?.id ?? null);
        setCoverImage(updated.coverImage ?? null);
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

              <div>
                <Label htmlFor="contentType" className="mb-1.5 inline-block">
                  Content type <span className="text-destructive">*</span>
                </Label>
                <Select
                  id="contentType"
                  {...register("contentType")}
                >
                  <option value="ARTICLE">Article</option>
                  <option value="VIDEO">Video</option>
                </Select>
                <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                  Articles use the rich-text editor. Videos use an external video URL (YouTube or Vimeo).
                </p>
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
            <h2 className="text-base font-semibold text-foreground">Editorial placement</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Control where this story appears on the homepage. Each placement is independent — a story can be in
              Hero, Featured and Magazine at the same time.
            </p>
            <div className="space-y-3">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3 text-sm transition-colors hover:border-primary/40">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                  {...register("isHero")}
                />
                <span className="min-w-0">
                  <strong className="block text-sm font-medium text-foreground">Show in Hero</strong>
                  <small className="mt-0.5 block text-xs leading-4 text-muted-foreground">
                    Display as a featured story in the top Hero section.
                  </small>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3 text-sm transition-colors hover:border-primary/40">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                  {...register("isFeatured")}
                />
                <span className="min-w-0">
                  <strong className="block text-sm font-medium text-foreground">Show in Featured Stories</strong>
                  <small className="mt-0.5 block text-xs leading-4 text-muted-foreground">
                    Display in the Featured Stories section below Hero.
                  </small>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3 text-sm transition-colors hover:border-primary/40">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                  {...register("isMagazine")}
                />
                <span className="min-w-0">
                  <strong className="block text-sm font-medium text-foreground">Show in Magazine</strong>
                  <small className="mt-0.5 block text-xs leading-4 text-muted-foreground">
                    Display in the &ldquo;From the Magazine&rdquo; carousel.
                  </small>
                </span>
              </label>
            </div>
          </section>

          {getValues("contentType") === "VIDEO" && (
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
              <h2 className="text-base font-semibold text-foreground">Video settings</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Add a YouTube or Vimeo video URL. The thumbnail, duration and transcript are optional.
              </p>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="videoUrl" className="mb-1.5 inline-block">
                    Video URL <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="videoUrl"
                    placeholder="https://www.youtube.com/watch?v=... or https://vimeo.com/..."
                    aria-invalid={errors.videoUrl ? true : undefined}
                    {...register("videoUrl")}
                  />
                  <p className="mt-1.5 text-[11px] leading-4 text-muted-foreground">
                    Only YouTube and Vimeo URLs are supported.
                  </p>
                  <FieldError message={errors.videoUrl?.message} />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <Label htmlFor="videoProvider" className="mb-1.5 inline-block">
                      Provider
                    </Label>
                    <Select id="videoProvider" {...register("videoProvider")}>
                      <option value="">Auto-detect</option>
                      <option value="youtube">YouTube</option>
                      <option value="vimeo">Vimeo</option>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="videoDuration" className="mb-1.5 inline-block">
                      Duration (seconds)
                    </Label>
                    <Input
                      id="videoDuration"
                      type="number"
                      min="1"
                      placeholder="120"
                      aria-invalid={errors.videoDuration ? true : undefined}
                      {...register("videoDuration")}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="videoTranscript" className="mb-1.5 inline-block">
                    Transcript
                  </Label>
                  <Textarea
                    id="videoTranscript"
                    rows={4}
                    maxLength={10000}
                    placeholder="Optional transcript or captions for accessibility and SEO"
                    {...register("videoTranscript")}
                  />
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>Optional. Improves accessibility and search indexing.</span>
                    <span>{(getValues("videoTranscript") ?? "").length}/10000</span>
                  </div>
                </div>
              </div>
            </section>
          )}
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
            coverImage={coverImage}
            onAltChange={handleAltChange}
            onCaptionChange={handleCaptionChange}
            onCoverChange={handleCoverChange}
            onCoverSelect={handleCoverSelect}
            onCoverClear={handleCoverClear}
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
