"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ApiError, ArticleListItem, clientApi, formatDate } from "@/lib/api";

interface BookmarkItem {
  id: string;
  createdAt: string;
  article: ArticleListItem;
}

export default function BookmarksPage() {
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    try {
      setBookmarks(await clientApi<BookmarkItem[]>("/bookmarks"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load bookmarks");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function remove(articleId: string) {
    try {
      await clientApi(`/bookmarks/${articleId}`, { method: "DELETE" });
      setBookmarks((prev) => prev.filter((b) => b.article.id !== articleId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not remove bookmark");
    }
  }

  return (
    <div className="account-page">
      <h1 className="account-page__title">Saved stories</h1>
      <p className="account-page__subtitle">Articles you bookmarked to read later.</p>
      {error && <p className="form-error">{error}</p>}
      {loading ? (
        <p className="muted">Loading bookmarks…</p>
      ) : bookmarks.length === 0 ? (
        <div className="panel">
          <p className="muted">No bookmarks yet.</p>
          <Link className="btn btn--primary" href="/">Browse stories</Link>
        </div>
      ) : (
        <div className="bookmark-list">
          {bookmarks.map((bookmark) => (
            <article className="bookmark-card" key={bookmark.id}>
              <Link href={`/${bookmark.article.slug}`} className="bookmark-card__media">
                <Image
                  src={bookmark.article.imageUrl || "/file.svg"}
                  alt={bookmark.article.imageAlt || bookmark.article.title}
                  width={220}
                  height={140}
                />
              </Link>
              <div className="bookmark-card__body">
                <span className="meta">{bookmark.article.category?.name}</span>
                <h2 className="bookmark-card__title">
                  <Link href={`/${bookmark.article.slug}`}>{bookmark.article.title}</Link>
                </h2>
                <p className="muted">{formatDate(bookmark.article.publishedAt)}</p>
                <button className="btn btn--sm btn--ghost" type="button" onClick={() => remove(bookmark.article.id)}>
                  Remove bookmark
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
