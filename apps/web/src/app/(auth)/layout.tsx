import type { Metadata } from "next";
import Link from "next/link";
import BrandMark from "@/components/layout/BrandMark";

export const metadata: Metadata = {
  title: "Account Access",
  description: "Sign in or create your TheInfoTik reader account.",
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-shell">
      <aside className="auth-shell__aside">
        <Link href="/" className="brand auth-brand" aria-label="TheInfoTik home">
          <span className="brand__mark">
            <BrandMark />
          </span>
          <span className="brand__text">
            <span className="brand__name">The Infotik</span>
            <span className="brand__tagline">Your source of information</span>
          </span>
        </Link>

        <div className="auth-shell__pitch">
          <span className="auth-shell__eyebrow">Reader account</span>
          <h2 className="auth-shell__headline">Stay informed. Never miss a story.</h2>
          <p className="auth-shell__quote">
            Read the latest stories, follow the topics that matter and join the conversation.
          </p>
          <ul className="auth-shell__points">
            <li>Save stories to read later</li>
            <li>Get notified about replies</li>
            <li>Manage your profile and security</li>
          </ul>
        </div>

        <Link className="auth-shell__back" href="/">
          <span aria-hidden="true">←</span> Back to homepage
        </Link>
      </aside>
      <main className="auth-shell__main">{children}</main>
    </div>
  );
}
