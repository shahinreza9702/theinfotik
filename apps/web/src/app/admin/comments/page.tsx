"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, ApiError, Comment } from "@/lib/api";

export default function AdminCommentsPage() {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchComments = useCallback(() => {
    let active = true;
    apiFetch<Comment[]>("/comments?scope=admin&limit=100")
      .then((payload) => {
        if (!active) return;
        setComments(payload.data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load comments");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  if (loading) return <div className="admin-loading" role="status"><p>Loading comments…</p></div>;
  if (error) return <div className="admin-card"><h1 className="admin-page-title">Comments</h1><p className="form-error">{error}</p></div>;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Comments</h1>
          <p className="admin-page-subtitle">Review and moderate user comments.</p>
        </div>
      </header>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Article</th>
              <th>Author</th>
              <th>Content</th>
              <th>Status</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {comments.length === 0 ? (
              <tr><td colSpan={6} className="muted">No comments found.</td></tr>
            ) : (
              comments.map((comment) => (
                <tr key={comment.id}>
                  <td>
                    {comment.article ? (
                      <Link href={`/${comment.article.slug}`} target="_blank" rel="noopener noreferrer">{comment.article.title}</Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{comment.user.name}</td>
                  <td className="comment-excerpt">{comment.content}</td>
                  <td>
                    <span className={`badge badge--${comment.status.toLowerCase()}`}>{comment.status}</span>
                  </td>
                  <td>{new Date(comment.createdAt).toLocaleDateString()}</td>
                  <td className="actions">
                    <Link className="admin-link" href={`/admin/comments/${comment.id}`}>Manage</Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
