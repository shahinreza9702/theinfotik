import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Account Access",
  description: "Sign in or create your TheInfoTik reader account.",
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-shell">
      <div className="auth-shell__aside">
        <a href="/" className="brand auth-brand" aria-label="TheInfoTik home">
          <span className="brand__text">
            <span className="brand__name">The Infotik</span>
            <span className="brand__tagline">Your source of information</span>
          </span>
        </a>
        <p className="auth-shell__quote">
          Read the latest stories, follow the topics that matter and join the conversation.
        </p>
        <a className="auth-shell__back" href="/">
          ← Back to homepage
        </a>
      </div>
      <div className="auth-shell__main">{children}</div>
    </div>
  );
}
