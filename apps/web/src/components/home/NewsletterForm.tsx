"use client";

import React, { useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";

interface NewsletterFormProps {
  title?: string;
  description?: string;
}

export default function NewsletterForm({
  title = "Stay informed with TheInfoTik",
  description = "Get the day's top stories delivered to your inbox every morning.",
}: NewsletterFormProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");
    try {
      const payload = await apiFetch<{ message: string }>("/newsletter/subscribe", {
        method: "POST",
        body: { email },
      });
      setStatus("success");
      setMessage(payload.data.message);
      setEmail("");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof ApiError ? error.message : "Subscription failed. Please try again.");
    }
  }

  return (
    <section className="newsletter" aria-labelledby="newsletter-title">
      <div>
        <h2 id="newsletter-title" className="newsletter__title">
          {title}
        </h2>
        <p className="newsletter__text">{description}</p>
      </div>
      <form className="newsletter__form" onSubmit={onSubmit}>
        <label htmlFor="newsletter-email" className="sr-only">
          Email address
        </label>
        <input
          id="newsletter-email"
          className="input"
          type="email"
          name="email"
          required
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
        />
        <button className="btn btn--primary" type="submit" disabled={status === "loading"}>
          {status === "loading" ? "Subscribing…" : "Subscribe"}
        </button>
      </form>
      {message && (
        <p className={`newsletter__message ${status === "error" ? "is-error" : "is-success"}`} role="status">
          {message}
        </p>
      )}
    </section>
  );
}
