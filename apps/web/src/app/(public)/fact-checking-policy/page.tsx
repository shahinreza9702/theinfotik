import type { Metadata } from "next";
import Link from "next/link";
import { POLICY_PATHS, buildStaticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildStaticPageMetadata({
  title: "Fact-Checking Policy",
  description:
    "How The Infotik fact-checks claims, verifies sources and reviews evidence before publishing news and analysis.",
  path: POLICY_PATHS.factChecking,
  keywords: [
    "fact-checking policy",
    "fact check standards",
    "The Infotik fact checking",
    "verified news",
  ],
});

export default function FactCheckingPolicyPage() {
  return (
    <main className="site-main">
      <div className="container">
        <article className="static-page prose">
          <span className="listing-header__eyebrow">Standards</span>
          <h1>Fact-Checking Policy</h1>
          <p>Last updated: December 2026</p>
          <p>
            Accurate reporting is the foundation of trust. This policy explains how The Infotik verifies
            the claims, statistics and assertions that appear in our journalism.
          </p>

          <h2>What we check</h2>
          <ul>
            <li>Claims of fact made by public officials, companies and sources.</li>
            <li>Numbers, dates and statistics quoted in our stories.</li>
            <li>Quotations, names, titles and official records.</li>
            <li>Images and videos used as evidence in reporting.</li>
          </ul>

          <h2>How we check</h2>
          <p>
            Reporters trace claims to primary documents, official records or direct observation wherever
            possible. When primary evidence is unavailable, we look for multiple independent sources and
            clearly explain the limits of what can be verified.
          </p>

          <h2>Sources and transparency</h2>
          <p>
            We tell readers how a fact was established and link to source documents when they are public.
            Anonymous sources are used only when the information is important and cannot be obtained
            otherwise, and an editor must approve their use.
          </p>

          <h2>Corrections</h2>
          <p>
            If a fact we published is wrong, we correct it promptly under our{" "}
            <Link href={POLICY_PATHS.corrections}>corrections policy</Link>. If we cannot verify a claim,
            we review the story with our{" "}
            <Link href={POLICY_PATHS.editorial}>editorial policy</Link> in mind.
          </p>

          <h2>Report a claim for review</h2>
          <p>
            Think a story contains an error? <Link href="/contact">Contact the newsroom</Link> with the
            article link and the evidence you want us to review.
          </p>
        </article>
      </div>
    </main>
  );
}
