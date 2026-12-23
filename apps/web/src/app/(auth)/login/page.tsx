import type { Metadata } from "next";
import { Suspense } from "react";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Sign In" };

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="auth-card"><p>Loading…</p></div>}>
      <LoginForm />
    </Suspense>
  );
}
