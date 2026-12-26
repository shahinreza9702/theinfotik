"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, ApiError, Comment, Comment as CommentType, formatDateTime, getMe, initials, User } from "@/lib/api";

interface CommentSectionProps {
  articleId: string;
  initialComments: CommentType[];
}

export default function CommentSection({ articleId, initialComments }: CommentSectionProps) {
  const pathname = usePathname();
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [user, setUser] = useState<User | null>(null);
  const [checkedAuth, setCheckedAuth] = useState(false);
  const [content, setContent] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    getMe()
      .then((me) => {
        if (active) setUser(me);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setCheckedAuth(true);
      });
    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const payload = await apiFetch<CommentType>("/comments", {
        method: "POST",
        body: { articleId, content },
      });
      setStatus("success");
      setMessage("Thanks! Your comment was submitted and is awaiting moderation.");
      setContent("");
      if (payload.data.status === "APPROVED") {
        setComments((prev) => [...prev, payload.data]);
      }
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof ApiError ? error.message : "Could not post comment. Please try again.");
    }
  }

  const topLevel = comments.filter((comment) => !comment.parentId);
  const replies = comments.filter((comment) => comment.parentId);

  return (
    <section className="comments" id="comments" aria-labelledby="comments-title">
      <h2 id="comments-title" className="comments__title">
        Comments ({comments.length})
      </h2>

      {topLevel.length === 0 ? (
        <p className="comments__empty">No comments yet. Be the first to share your thoughts.</p>
      ) : (
        <ul className="comments__list">
          {topLevel.map((comment) => (
            <li key={comment.id} className="comment">
              <div className="comment__avatar" aria-hidden="true">
                {initials(comment.user.name)}
              </div>
              <div className="comment__body">
                <div className="comment__header">
                  <strong>{comment.user.name}</strong>
                  <time dateTime={comment.createdAt}>{formatDateTime(comment.createdAt)}</time>
                </div>
                <p className="comment__content">{comment.content}</p>
                {replies
                  .filter((reply) => reply.parentId === comment.id)
                  .map((reply) => (
                    <div key={reply.id} className="comment comment--reply">
                      <div className="comment__body">
                        <div className="comment__header">
                          <strong>{reply.user.name}</strong>
                          <time dateTime={reply.createdAt}>{formatDateTime(reply.createdAt)}</time>
                        </div>
                        <p className="comment__content">{reply.content}</p>
                      </div>
                    </div>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="comment-form-wrap">
        <h3 className="comment-form-wrap__title">Leave a comment</h3>
        {!checkedAuth ? (
          <p className="comments__empty">Checking your account…</p>
        ) : user ? (
          <form className="comment-form" onSubmit={onSubmit}>
            <label htmlFor="comment-content" className="sr-only">
              Your comment
            </label>
            <textarea
              id="comment-content"
              className="input comment-form__textarea"
              rows={4}
              minLength={2}
              maxLength={2000}
              required
              placeholder={`Commenting as ${user.name}…`}
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
            <div className="comment-form__footer">
              <span className="comment-form__hint">Comments are reviewed before appearing publicly.</span>
              <button className="btn btn--primary" type="submit" disabled={status === "loading"}>
                {status === "loading" ? "Posting…" : "Post comment"}
              </button>
            </div>
            {message && (
              <p className={`comment-form__message ${status === "error" ? "is-error" : "is-success"}`} role="status">
                {message}
              </p>
            )}
          </form>
        ) : (
          <p className="comments__empty">
            <Link href={`/login?next=${encodeURIComponent(pathname ?? "/")}`} className="link">
              Log in
            </Link>{" "}
            or{" "}
            <Link href="/register" className="link">
              create a free account
            </Link>{" "}
            to join the discussion.
          </p>
        )}
      </div>
    </section>
  );
}
