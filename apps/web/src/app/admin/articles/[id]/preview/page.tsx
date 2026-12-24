"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, ApiError, ArticleDetail } from "@/lib/api";

export default function AdminArticlePreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const [article, setArticle] = useState<ArticleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [articleId, setArticleId] = useState("");

  useEffect(() => {
    let active = true;
    let resolvedId = "";
    params.then((p) => {
      resolvedId = p.id;
      setArticleId(resolvedId);
    });

    apiFetch<ArticleDetail>(`/articles/id/${resolvedId}`)
      .then((payload) => {
        if (!active) return;
        setArticle(payload.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load article");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params]);

  if (loading) return <div className="admin-loading" role="status"><p>Loading preview…</p></div>;
  if (error) return <div className="admin-card"><h1 className="admin-page-title">Preview</h1><p className="form-error">{error}</p></div>;
  if (!article) return <div className="admin-card">Article not found.</div>;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Preview</h1>
          <p className="admin-page-subtitle">{article.title}</p>
        </div>
        <Link className="btn" href={`/admin/articles/${articleId}/edit`}>Edit</Link>
        <Link className="btn btn--primary" href={`/${article.slug}`} target="_blank" rel="noopener noreferrer">
          View Published
        </Link>
      </header>

      <div className="preview-wrap">
        <article className="article-preview">
          <header className="article-header">
            <div className="article-header__meta">
              <span className="badge">{article.status}</span>
              <Link href={`/${article.category.slug}`}>{article.category.name}</Link>
            </div>
            <h1 className="article-header__title">{article.title}</h1>
            {article.excerpt && <p className="article-header__excerpt">{article.excerpt}</p>}
            <div className="article-byline">
              <Link href={`/author/${article.author.username}`}>{article.author.name}</Link>
              <time>{new Date(article.createdAt).toLocaleDateString()}</time>
            </div>
          </header>

          {article.coverImage && (
            <figure className="article-cover">
              <img src={article.coverImage.url} alt={article.coverImage.alt || article.title} className="preview-cover-img" />
              {article.coverImage.altText && <figcaption>{article.coverImage.altText}</figcaption>}
            </figure>
          )}

          <div className="article-body" dangerouslySetInnerHTML={{ __html: article.content }} />

          {article.tags.length > 0 && (
            <footer className="article-tags">
              <span className="article-tags__label">Tags:</span>
              {article.tags.map((tag) => (
                <Link key={tag.id} className="tag-pill" href={`/tag/${tag.slug}`}>{tag.name}</Link>
              ))}
            </footer>
          )}
        </article>
      </div>

      <div className="preview-note">
        <p>This preview is only visible to authenticated editorial staff. Public URL: <code>{`/${article.slug}`}</code></p>
      </div>
    </div>
  );
}
