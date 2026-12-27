"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, getMe, login, Role } from "@/lib/api";

function homeForRole(role: Role): string {
  if (["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR", "MODERATOR"].includes(role)) return "/admin/dashboard";
  return "/account";
}

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    getMe()
      .then((user) => {
        if (!active || !user) return;
        const target = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : homeForRole(user.role);
        router.replace(target);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [nextParam, router]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(identifier.trim(), password);
      const target = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : homeForRole(user.role);
      router.push(target);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <section className="auth-card">
      <h1 className="auth-card__title">Welcome back</h1>
      <p className="auth-card__subtitle">Sign in to manage your account or the newsroom.</p>
      <form className="auth-form" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="login-identifier">Email or username</label>
          <input
            id="login-identifier"
            className="input"
            name="identifier"
            type="text"
            autoComplete="username"
            required
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div className="field">
          <div className="field__label-row">
            <label htmlFor="login-password">Password</label>
            <Link href="/forgot-password" className="field__link">
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            className="input"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
          />
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn--primary auth-submit" type="submit" disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="auth-card__footer">
        Don&apos;t have an account? <Link href="/register">Create one</Link>
      </p>
    </section>
  );
}
