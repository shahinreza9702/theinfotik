import type { Metadata } from "next";
import { buildStaticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildStaticPageMetadata({
  title: "Privacy Policy",
  description:
    "How The Infotik collects, uses and protects your personal information.",
  path: "/privacy",
  keywords: ["privacy policy", "The Infotik privacy", "reader data"],
});

export default function PrivacyPage() {
  return (
    <main className="site-main">
      <div className="container">
        <article className="static-page prose">
          <span className="listing-header__eyebrow">Legal</span>
          <h1>Privacy Policy</h1>
          <p>Last updated: December 2026</p>
          <p>
            TheInfoTik respects your privacy. This policy explains what information we collect when you use our
            website and how we use it.
          </p>
          <h2>Information we collect</h2>
          <ul>
            <li>Account information such as your name, username and email address when you register.</li>
            <li>Content you submit, including comments, bookmarks and newsletter subscriptions.</li>
            <li>Technical data such as IP address, browser type and pages viewed, used for security and analytics.</li>
          </ul>
          <h2>How we use information</h2>
          <p>
            We use your information to operate reader accounts, moderate comments, send newsletter updates you
            requested, measure readership, prevent abuse and improve our journalism.
          </p>
          <h2>Cookies</h2>
          <p>
            We use strictly necessary cookies for authentication and security. Our authentication cookie is
            HTTP-only and cannot be read by scripts. If you sign in, a CSRF protection cookie is also set.
          </p>
          <h2>Data retention and security</h2>
          <p>
            Passwords are stored as strong one-way hashes. We retain account and audit data only as long as needed
            for operational, legal and security purposes.
          </p>
          <h2>Your rights</h2>
          <p>
            You may request access to, correction of, or deletion of your personal information by contacting our
            team at news@theinfotik.example.
          </p>
        </article>
      </div>
    </main>
  );
}
