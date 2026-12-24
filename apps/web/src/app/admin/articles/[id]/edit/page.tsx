"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiError, ArticleDetail, Category, Tag } from "@/lib/api";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { MediaPickerModal } from "@/components/admin/MediaPickerModal";

type ArticleStatus = "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "PUBLISHED" | "REJECTED" | "ARCHIVED";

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
  status: ArticleStatus;
  isFeatured: boolean;
}

export default function AdminArticleEditPage({ params }: { params: Promise<{ id: string }> }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [form, setForm] = useState<ArticleFormData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [articleId, setArticleId] = useState("");
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [coverImage, setCoverImage] = useState<{ id: string; fileName: string } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { id } = await params;
        if (!id) throw new Error("Missing article id");
        setArticleId(id);
        const [articlePayload, catRes, tagRes] = await Promise.all([
          apiFetch<ArticleDetail>(`/articles/id/${encodeURIComponent(id)}`),
          apiFetch<Category[]>("/categories?limit=100"),
          apiFetch<Tag[]>("/tags?limit=200"),
        ]);
        if (!active) return;
        setCategories(catRes.data);
        setTags(tagRes.data);
        setArticle(articlePayload.data);
        setCoverImage(articlePayload.data.coverImage ? { id: articlePayload.data.coverImage.id, fileName: articlePayload.data.coverImage.fileName || "Current cover image" } : null);
        setForm({
          title: articlePayload.data.title,
          slug: articlePayload.data.slug,
          excerpt: articlePayload.data.excerpt ?? "",
          content: articlePayload.data.content,
          categoryId: articlePayload.data.categoryId,
          coverImageId: articlePayload.data.coverImage?.id ?? null,
          tags: articlePayload.data.tags.map((t) => t.id),
          seoTitle: articlePayload.data.seoTitle ?? "",
          seoDescription: articlePayload.data.seoDescription ?? "",
          canonicalUrl: articlePayload.data.canonicalUrl ?? "",
          status: articlePayload.data.status as ArticleStatus,
          isFeatured: articlePayload.data.isFeatured,
        });
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load article");
        setLoading(false);
      }
    }
    void load();

    return () => {
      active = false;
    };
  }, [params]);

  const handleChange = (key: keyof ArticleFormData, value: unknown) => {
    if (!form) return;
    setForm((prev) => ({ ...prev, [key]: value } as ArticleFormData));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || !articleId) return;
    setSaving(true);
    try {
      await apiFetch(`/articles/${articleId}`, {
        method: "PATCH",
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
          isFeatured: form.isFeatured,
        },
      });
      window.location.href = "/admin/articles";
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update article");
      setSaving(false);
    }
  };

  if (loading) return <div className="space-y-6"><div className="h-12 w-72 animate-pulse rounded-2xl bg-muted" /><div className="h-[680px] animate-pulse rounded-2xl bg-muted" /></div>;
  if (error) return <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6"><h1 className="text-2xl font-bold">Edit Article</h1><p className="mt-2 text-sm text-destructive">{error}</p></div>;
  if (!article || !form) return <div className="rounded-2xl border bg-card p-6">Article not found.</div>;

  return (
    <div className="space-y-6 pb-24">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Editorial workspace</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Edit article</h1><p className="mt-1 max-w-2xl truncate text-sm text-muted-foreground">{article.title}</p></div><Link className="rounded-xl border bg-card px-4 py-2.5 text-sm font-semibold shadow-sm hover:bg-muted" href="/admin/articles">Back to articles</Link></header>
      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]" noValidate>
        <div className="space-y-6">
          <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"><h2 className="text-lg font-semibold">Story details</h2><p className="mt-1 text-sm text-muted-foreground">Headline, slug, summary and category.</p><div className="mt-5 space-y-5">
            <label className="block text-sm font-medium">Title <input name="title" defaultValue={form.title} onChange={(e) => handleChange("title", e.target.value)} className="mt-2 h-12 w-full rounded-xl border bg-background px-4 text-lg outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" required /></label>
            <label className="block text-sm font-medium">Slug <input name="slug" defaultValue={form.slug} onChange={(e) => handleChange("slug", e.target.value)} className="mt-2 h-11 w-full rounded-xl border bg-background px-4 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" /></label>
            <label className="block text-sm font-medium">Excerpt <textarea name="excerpt" defaultValue={form.excerpt} onChange={(e) => handleChange("excerpt", e.target.value)} rows={3} className="mt-2 min-h-24 w-full rounded-xl border bg-background px-4 py-3 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" /></label>
            <label className="block text-sm font-medium">Category <select name="categoryId" value={form.categoryId} onChange={(e) => handleChange("categoryId", e.target.value)} className="mt-2 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" required><option value="">Select a category</option>{categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}</select></label>
          </div></section>
          <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7"><h2 className="text-lg font-semibold">Article content</h2><RichTextEditor value={form.content} onChange={(value) => handleChange("content", value)} aria-label="Article content" /><div className="mt-5 grid gap-5 sm:grid-cols-2"><label className="block text-sm font-medium">SEO title<input name="seoTitle" defaultValue={form.seoTitle} onChange={(e) => handleChange("seoTitle", e.target.value)} maxLength={120} className="mt-2 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" /></label><label className="block text-sm font-medium">SEO description<input name="seoDescription" defaultValue={form.seoDescription} onChange={(e) => handleChange("seoDescription", e.target.value)} maxLength={220} className="mt-2 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" /></label><label className="block text-sm font-medium sm:col-span-2">Canonical URL<input name="canonicalUrl" defaultValue={form.canonicalUrl} onChange={(e) => handleChange("canonicalUrl", e.target.value)} className="mt-2 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10" /></label></div></section>
        </div>
        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start"><section className="rounded-2xl border bg-card p-5 shadow-sm"><h2 className="text-lg font-semibold">Publishing</h2><select name="status" value={form.status} onChange={(e) => handleChange("status", e.target.value as ArticleStatus)} className="mt-4 h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"><option value="DRAFT">Draft</option><option value="PENDING_REVIEW">Pending Review</option><option value="APPROVED">Approved</option><option value="PUBLISHED">Published</option><option value="REJECTED">Rejected</option><option value="ARCHIVED">Archived</option></select><label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm"><input type="checkbox" checked={form.isFeatured} onChange={(e) => handleChange("isFeatured", e.target.checked)} className="h-4 w-4 accent-primary" /><span><strong className="block">Featured article</strong><small className="text-muted-foreground">Show in featured sections.</small></span></label></section><section className="rounded-2xl border bg-card p-5 shadow-sm"><h2 className="text-lg font-semibold">Tags</h2><div className="mt-4 flex flex-wrap gap-2">{tags.map((tag) => <label key={tag.id} className="inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium has-[:checked]:border-primary has-[:checked]:bg-primary/10"><input type="checkbox" checked={form.tags.includes(tag.id)} onChange={(e) => setForm((prev) => prev ? ({ ...prev, tags: e.target.checked ? [...prev.tags, tag.id] : prev.tags.filter((t) => t !== tag.id) }) : prev)} />{tag.name}</label>)}</div></section><section className="rounded-2xl border bg-card p-5 shadow-sm"><h2 className="text-lg font-semibold">Cover image</h2><button type="button" onClick={() => setMediaPickerOpen(true)} className="mt-4 w-full rounded-xl border border-dashed p-4 text-sm font-medium text-primary hover:bg-primary/5">{coverImage ? `Selected: ${coverImage.fileName}` : "Choose from media library"}</button><label className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm"><input type="checkbox" checked={Boolean(form.coverImageId)} onChange={(e) => handleChange("coverImageId", e.target.checked ? coverImage?.id ?? null : null)} className="h-4 w-4 accent-primary" disabled={!coverImage} /><span><strong className="block">Use as cover image</strong><small className="text-muted-foreground">Save this image with the article.</small></span></label></section><div className="sticky bottom-4 rounded-2xl border bg-card/95 p-3 shadow-xl backdrop-blur"><button type="submit" className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60" disabled={saving}>{saving ? "Saving…" : "Save Changes"}</button></div></aside>
        <MediaPickerModal open={mediaPickerOpen} onOpenChange={setMediaPickerOpen} onSelect={(media) => { setCoverImage(media); handleChange("coverImageId", media.id); }} title="Select cover image" description="Choose or upload an image for this article." />
      </form>
    </div>
  );
}
