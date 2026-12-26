"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  ExternalLink,
  Eye,
  Pencil,
  UserRound,
} from "lucide-react";
import { ErrorState } from "@/components/admin/States";
import { ArticleStatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  apiFetch,
  type ArticleDetail,
  errorMessage,
  formatDate,
  formatDateTime,
  formatNumber,
  readingTime,
} from "@/lib/api";

export default function AdminArticlePreviewPage() {
  const params = useParams<{ id: string | string[] }>();
  const articleId = Array.isArray(params.id) ? params.id[0] : params.id;
  const [article, setArticle] = React.useState<ArticleDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    let active = true;
    async function load() {
      if (!articleId) {
        setError("Article not found.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");
      try {
        const payload = await apiFetch<ArticleDetail>(
          `/articles/id/${encodeURIComponent(articleId)}`
        );
        if (!active) return;
        setArticle(payload.data);
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setError(errorMessage(err, "Could not load the article preview."));
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [articleId, reloadKey]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div>
              <Skeleton className="h-3 w-24" />
              <Skeleton className="mt-1.5 h-7 w-48" />
            </div>
          </div>
          <Skeleton className="h-10 w-40" />
        </div>
        <div className="mx-auto w-full max-w-4xl rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <Skeleton className="h-5 w-24 rounded-full" />
          <Skeleton className="mt-4 h-10 w-4/5" />
          <Skeleton className="mt-3 h-4 w-2/3" />
          <Skeleton className="mt-6 aspect-[16/9] w-full rounded-xl" />
          <div className="mt-6 space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href="/admin/articles" aria-label="Back to articles">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Article preview</h1>
            <p className="text-sm text-muted-foreground">Preview unavailable.</p>
          </div>
        </div>
        <ErrorState
          title="Could not load this preview"
          message={error || "Article not found."}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <Button variant="outline" size="icon" asChild>
            <Link href={`/admin/articles/${article.id}/edit`} aria-label="Back to editor">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
              Admin preview
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Article preview</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              This is how the story will look to readers once published.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href={`/admin/articles/${article.id}/edit`}>
              <Pencil className="h-4 w-4" />
              Edit article
            </Link>
          </Button>
          {article.status === "PUBLISHED" ? (
            <Button asChild>
              <Link href={`/${article.slug}`} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
                View live
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      <article className="mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/30 px-5 py-3 sm:px-8">
          <ArticleStatusBadge status={article.status} />
          <span className="text-xs text-muted-foreground">
            Last updated {formatDateTime(article.updatedAt)}
          </span>
          {article.isFeatured ? (
            <span className="rounded-full bg-warning/15 px-2.5 py-1 text-[11px] font-semibold text-warning">
              Featured
            </span>
          ) : null}
        </div>

        <div className="px-5 py-6 sm:px-8 sm:py-8">
          <header>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                {article.category.name}
              </span>
              {article.isBreaking ? (
                <span className="rounded-full bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive">
                  Breaking
                </span>
              ) : null}
            </div>

            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
              {article.title}
            </h1>
            {article.excerpt ? (
              <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">
                {article.excerpt}
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-border py-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <UserRound className="h-3.5 w-3.5" />
                {article.author.name}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                {article.publishedAt ? formatDate(article.publishedAt) : "Not published yet"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                {readingTime(article.content)} min read
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5" />
                {formatNumber(article.viewCount)} views
              </span>
            </div>
          </header>

          {article.coverImage ? (
            <figure className="mt-6 overflow-hidden rounded-xl border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={article.coverImage.url}
                alt={article.coverImage.alt || article.coverImage.altText || article.title}
                className="max-h-[440px] w-full object-cover"
              />
              {article.coverImage.altText ? (
                <figcaption className="border-t border-border px-4 py-2 text-center text-xs text-muted-foreground">
                  {article.coverImage.altText}
                </figcaption>
              ) : null}
            </figure>
          ) : null}

          <div
            className="admin-prose mt-7"
            // Content is sanitized server-side before it is stored.
            dangerouslySetInnerHTML={{ __html: article.content }}
          />

          {article.tags.length > 0 ? (
            <footer className="mt-8 flex flex-wrap items-center gap-2 border-t border-border pt-5">
              <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Tags
              </span>
              {article.tags.map((tag) => (
                <span
                  key={tag.id}
                  className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground"
                >
                  {tag.name}
                </span>
              ))}
            </footer>
          ) : null}
        </div>
      </article>
    </div>
  );
}
