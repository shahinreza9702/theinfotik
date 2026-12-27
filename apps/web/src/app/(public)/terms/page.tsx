import type { Metadata } from "next";
import { buildStaticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildStaticPageMetadata({
  title: "Terms & Conditions",
  description: "Terms and conditions governing the use of The Infotik.",
  path: "/terms",
  keywords: ["terms and conditions", "The Infotik terms", "site usage"],
});

export default function TermsPage() {
  return (
    <main className="site-main">
      <div className="container">
        <article className="static-page prose">
          <span className="listing-header__eyebrow">Legal</span>
          <h1>Terms &amp; Conditions</h1>
          <p>Last updated: December 2026</p>
          <p>
            By accessing or using TheInfoTik, you agree to these terms. If you do not agree, please do not use the
            site.
          </p>
          <h2>Use of content</h2>
          <p>
            Articles, photographs and other content published on TheInfoTik are protected by applicable copyright
            law. You may share links and short excerpts with attribution, but may not republish full articles
            without permission.
          </p>
          <h2>Reader accounts and comments</h2>
          <ul>
            <li>You are responsible for keeping your login credentials confidential.</li>
            <li>Comments are moderated and may be held, edited or removed for abuse, spam or unlawful content.</li>
            <li>You must not post hateful, defamatory, misleading or privacy-invading material.</li>
          </ul>
          <h2>Editorial content</h2>
          <p>
            We work to ensure accuracy but provide content on an “as is” basis without warranties of completeness or
            fitness for a particular purpose. We may update or correct articles at any time.
          </p>
          <h2>Termination</h2>
          <p>
            We reserve the right to suspend or terminate accounts that violate these terms or put the community at
            risk.
          </p>
          <h2>Contact</h2>
          <p>Questions about these terms can be sent to news@theinfotik.example.</p>
        </article>
      </div>
    </main>
  );
}
