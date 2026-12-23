"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [isError, setIsError] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setIsError(false);
    try {
      const payload = await apiFetch<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: { email },
      });
      setMessage(payload.data.message);
      setEmail("");
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof ApiError ? error.message : "Request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="auth-card">
      <h1 className="auth-card__title">Reset your password</h1>
      <p className="auth-card__subtitle">
        Enter your account email and we will prepare password reset instructions. For now, an administrator
        completes resets after verifying your identity.
      </p>
      <form className="auth-form" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="forgot-email">Email</label>
          <input
            id="forgot-email"
            className="input"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />
        </div>
        {message && (
          <p className={isError ? "form-error" : "form-success"} role="status">
            {message}
          </p>
        )}
        <button className="btn btn--primary auth-submit" type="submit" disabled={loading}>
          {loading ? "Sending…" : "Request reset"}
        </button>
      </form>
      <p className="auth-card__footer">
        Remembered it? <Link href="/login">Back to sign in</Link>
      </p>
    </section>
  );
}
