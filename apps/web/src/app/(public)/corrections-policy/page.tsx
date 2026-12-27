import type { Metadata } from "next";
import Link from "next/link";
import { POLICY_PATHS, buildStaticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildStaticPageMetadata({
  title: "Corrections Policy",
  description:
    "How The Infotik reviews error reports, issues corrections and updates published articles transparently.",
  path: POLICY_PATHS.corrections,
  keywords: [
    "corrections policy",
    "report an error",
    "article corrections",
    "The Infotik corrections",
  ],
});

export default function CorrectionsPolicyPage() {
  return (
    <main className="site-main">
      <div className="container">
        <article className="static-page prose">
          <span className="listing-header__eyebrow">Standards</span>
          <h1>Corrections Policy</h1>
          <p>Last updated: December 2026</p>
          <p>
            We aim to get every story right, and we correct mistakes openly when we get something wrong.
            This policy describes how errors are reviewed, fixed and disclosed.
          </p>

          <h2>Reporting an error</h2>
          <p>
            Email <a href="mailto:news@theinfotik.example">news@theinfotik.example</a> or use our{" "}
            <Link href="/contact">contact page</Link>. Include the article link, the specific passage
            you believe is wrong and, if possible, the evidence supporting the correction.
          </p>

          <h2>Review</h2>
          <p>
            An editor reviews every report against the original source material. If the story requires a
            change, the editorial team updates the article and records what changed.
          </p>

          <h2>How corrections appear</h2>
          <ul>
            <li>Factual errors are corrected promptly and clearly noted in the article.</li>
            <li>
              Significant corrections include a note explaining what was wrong and what was changed.
            </li>
            <li>
              Clarifications that do not change the facts may be added to make the meaning unambiguous.
            </li>
            <li>The article&apos;s update date is refreshed when a correction is made.</li>
          </ul>

          <h2>Updates after publication</h2>
          <p>
            Developing stories may be updated as new information is confirmed. We distinguish ordinary
            updates from corrections, and we do not silently change facts that affect the substance of a
            story.
          </p>

          <h2>Standards</h2>
          <p>
            Corrections are handled alongside our{" "}
            <Link href={POLICY_PATHS.editorial}>editorial policy</Link> and{" "}
            <Link href={POLICY_PATHS.factChecking}>fact-checking policy</Link>.
          </p>
        </article>
      </div>
    </main>
  );
}
