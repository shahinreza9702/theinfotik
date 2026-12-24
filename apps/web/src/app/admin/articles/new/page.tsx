"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiError, Category, Tag, MediaItem } from "@/lib/api";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { MediaPickerModal } from "@/components/admin/MediaPickerModal";

interface ArticleFormData {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  categoryId: string;
  coverImageId: string | null;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  status: "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "PUBLISHED" | "ARCHIVED";
  isFeatured: boolean;
}

export default function AdminArticleNewPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [form, setForm] = useState<ArticleFormData>({
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    categoryId: "",
    coverImageId: null,
    tags: [],
    seoTitle: "",
    seoDescription: "",
    canonicalUrl: "",
    status: "DRAFT",
    isFeatured: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [coverImage, setCoverImage] = useState<MediaItem | null>(null);
  const [editorImage, setEditorImage] = useState<{ id: string; src: string; alt: string; caption: string } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<Category[]>("/categories?limit=100"),
      apiFetch<Tag[]>("/tags?limit=200"),
    ])
      .then(([catRes, tagRes]) => {
        if (!active) return;
        setCategories(catRes.data);
        setTags(tagRes.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load form data");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (key: keyof ArticleFormData, value: unknown) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/articles", {
        method: "POST",
        body: {
          title: form.title,
          slug: form.slug || undefined,
          excerpt: form.excerpt || null,
          content: form.content,
          categoryId: form.categoryId,
          coverImageId: form.coverImageId,
          tags: form.tags,
          seoTitle: form.seoTitle || null,
          seoDescription: form.seoDescription || null,
          canonicalUrl: form.canonicalUrl || null,
          status: form.status,
          isFeatured: form.isFeatured,
        },
      });
      // Redirect to articles list on success (server-side navigation)
      window.location.href = "/admin/articles";
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create article");
      setSaving(false);
    }
  };

  if (loading) return <div className="space-y-6"><div className="h-12 w-72 animate-pulse rounded-2xl bg-muted" /><div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"><div className="h-[680px] animate-pulse rounded-2xl bg-muted" /><div className="h-96 animate-pulse rounded-2xl bg-muted" /></div></div>;
  if (error) return <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h1 className="text-2xl font-bold">New Article</h1><p className="mt-2 text-sm text-destructive">{error}</p></div>;

  return (
    <div className="space-y-6 pb-24">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Editorial workspace</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">Create article</h1>
          <p className="mt-1 text-sm text-muted-foreground">Write, optimize, and submit a story for your newsroom.</p>
        </div>
        <Link className="rounded-xl border bg-card px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:bg-muted" href="/admin/articles">Cancel</Link>
      </header>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]" noValidate>
        <div className="space-y-6">
          <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
            <div className="mb-6"><h2 className="text-lg font-semibold">Story details</h2><p className="mt-1 text-sm text-muted-foreground">Start with a clear headline and a compelling summary.</p></div>
          <div className="space-y-5">
          <div>
            <label className="mb-2 block text-sm font-medium">Title <span className="text-destructive">*</span></label>
            <input
              name="title"
              defaultValue={form.title}
              onChange={(e) => handleChange("title", e.target.value)}
              className="h-12 w-full rounded-xl border bg-background px-4 text-lg font-medium outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
              required
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium">Slug</label>
            <input
              name="slug"
              defaultValue={form.slug}
              onChange={(e) => handleChange("slug", e.target.value)}
              className="h-11 w-full rounded-xl border bg-background px-4 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
              placeholder="Auto-generated from title"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium">Excerpt</label>
            <textarea
              name="excerpt"
              defaultValue={form.excerpt}
              onChange={(e) => handleChange("excerpt", e.target.value)}
              className="min-h-28 w-full resize-y rounded-xl border bg-background px-4 py-3 text-sm leading-6 outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
              rows={3}
              placeholder="Short summary of the article"
            />
          </div></div></section>
          <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"><div className="mb-5"><h2 className="text-lg font-semibold">Article content</h2><p className="mt-1 text-sm text-muted-foreground">Use clear paragraphs and helpful context for readers.</p></div>
          <div>
            <label className="mb-2 block text-sm font-medium">Category <span className="text-destructive">*</span></label>
            <select
              name="categoryId"
              value={form.categoryId}
              onChange={(e) => handleChange("categoryId", e.target.value)}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
              required
            >
              <option value="">Select a category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>
          <div className="mt-5">
            <label className="mb-2 block text-sm font-medium">Content <span className="text-destructive">*</span></label>
            <RichTextEditor value={form.content} onChange={(value) => handleChange("content", value)} coverImageId={form.coverImageId} onCoverImageChange={(id) => handleChange("coverImageId", id)} onImageSelect={setEditorImage} aria-label="Article content" />
          </div></section>
          <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"><h2 className="text-lg font-semibold">Search appearance</h2><p className="mt-1 text-sm text-muted-foreground">Optional metadata for search engines and canonical attribution.</p><div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium">SEO title</label>
            <input
              name="seoTitle"
              defaultValue={form.seoTitle}
              onChange={(e) => handleChange("seoTitle", e.target.value)}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
              maxLength={120}
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium">SEO description</label>
            <input
              name="seoDescription"
              defaultValue={form.seoDescription}
              onChange={(e) => handleChange("seoDescription", e.target.value)}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
              maxLength={220}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-2 block text-sm font-medium">Canonical URL</label>
            <input
              name="canonicalUrl"
              defaultValue={form.canonicalUrl}
              onChange={(e) => handleChange("canonicalUrl", e.target.value)}
              className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
              placeholder="https://example.com/original-article"
            />
          </div></div></section>
        </div>
        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <section className="rounded-2xl border bg-card p-5 shadow-sm"><h2 className="text-lg font-semibold">Publishing</h2><p className="mt-1 text-sm text-muted-foreground">Choose how this story enters the editorial workflow.</p><div className="mt-5">
            <label className="mb-2 block text-sm font-medium">Status</label>
            <select name="status" value={form.status} onChange={(e) => handleChange("status", e.target.value as ArticleFormData["status"])} className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"><option value="DRAFT">Draft</option><option value="PENDING_REVIEW">Submit for review</option></select><label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm"><input type="checkbox" checked={form.isFeatured} onChange={(e) => handleChange("isFeatured", e.target.checked)} className="h-4 w-4 accent-primary" /><span><strong className="block">Featured article</strong><small className="text-muted-foreground">Show this story in featured sections.</small></span></label>
          </div></section>
          <section className="rounded-2xl border bg-card p-5 shadow-sm"><label className="mb-2 block text-sm font-medium">Tags</label><p className="mb-3 text-xs text-muted-foreground">Search an existing tag or create a new one.</p>
            <div className="flex flex-wrap gap-2 rounded-xl border bg-background p-3">
              {tags.map((tag) => (
                <label key={tag.id} className="inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition hover:border-primary has-[:checked]:border-primary has-[:checked]:bg-primary/10">
                  <input
                    type="checkbox"
                    value={tag.id}
                    checked={form.tags.includes(tag.id)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setForm((prev) => ({
                        ...prev,
                        tags: checked ? [...prev.tags, tag.id] : prev.tags.filter((id) => id !== tag.id),
                      }));
                    }}
                  />
                  {tag.name}
                </label>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border bg-card p-5 shadow-sm"><h2 className="text-lg font-semibold">Cover image</h2><p className="mt-1 text-sm text-muted-foreground">Choose the image that represents this article in listings.</p><button type="button" onClick={() => setMediaPickerOpen(true)} className="mt-4 w-full rounded-xl border border-dashed p-4 text-sm font-medium text-primary hover:bg-primary/5">{coverImage ? `Selected: ${coverImage.fileName}` : "Choose from media library"}</button><label className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm"><input type="checkbox" checked={Boolean(form.coverImageId)} onChange={(e) => handleChange("coverImageId", e.target.checked ? coverImage?.id ?? null : null)} className="h-4 w-4 accent-primary" disabled={!coverImage} /><span><strong className="block">Use selected image as cover</strong><small className="text-muted-foreground">This image will be saved with the article.</small></span></label></section>
          <div className="sticky bottom-4 rounded-2xl border bg-card/95 p-3 shadow-xl backdrop-blur"><button type="submit" className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60" disabled={saving}>
            {saving ? "Creating…" : "Save Article"}
          </button></div>
        </aside>
        <MediaPickerModal open={mediaPickerOpen} onOpenChange={setMediaPickerOpen} onSelect={(media) => { setCoverImage(media); handleChange("coverImageId", media.id); }} title="Select cover image" description="Choose or upload an image for this article." />
      </form>
    </div>
  );
}
