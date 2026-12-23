"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, getMe, register } from "@/lib/api";

export default function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", username: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function update(field: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [field]: field === "username" ? value.toLowerCase() : value }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await register({
        name: form.name,
        username: form.username,
        email: form.email,
        password: form.password,
      });
      router.push("/account");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to create account. Please try again.");
      setLoading(false);
    }
  }

  return (
    <section className="auth-card">
      <h1 className="auth-card__title">Create your account</h1>
      <p className="auth-card__subtitle">Join TheInfoTik to comment, bookmark stories and follow authors.</p>
      <form className="auth-form" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="register-name">Full name</label>
          <input
            id="register-name"
            className="input"
            type="text"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
            placeholder="Your name"
          />
        </div>
        <div className="field">
          <label htmlFor="register-username">Username</label>
          <input
            id="register-username"
            className="input"
            type="text"
            required
            minLength={3}
            maxLength={30}
            pattern="[a-z0-9_]{3,30}"
            title="3-30 characters: lowercase letters, numbers and underscores"
            autoComplete="username"
            value={form.username}
            onChange={(event) => update("username", event.target.value)}
            placeholder="your_username"
          />
        </div>
        <div className="field">
          <label htmlFor="register-email">Email</label>
          <input
            id="register-email"
            className="input"
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div className="field">
          <label htmlFor="register-password">Password</label>
          <input
            id="register-password"
            className="input"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => update("password", event.target.value)}
            placeholder="At least 8 characters"
          />
          <span className="field__hint">Use uppercase, lowercase letters and a number.</span>
        </div>
        <div className="field">
          <label htmlFor="register-confirm">Confirm password</label>
          <input
            id="register-confirm"
            className="input"
            type="password"
            required
            autoComplete="new-password"
            value={form.confirm}
            onChange={(event) => update("confirm", event.target.value)}
            placeholder="Repeat your password"
          />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn--primary auth-submit" type="submit" disabled={loading}>
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="auth-card__footer">
        Already registered? <Link href="/login">Sign in</Link>
      </p>
    </section>
  );
}
