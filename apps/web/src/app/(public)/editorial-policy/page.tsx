import type { Metadata } from "next";
import Link from "next/link";
import { POLICY_PATHS, buildStaticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildStaticPageMetadata({
  title: "Editorial Policy",
  description:
    "The Infotik editorial policy: independence, accuracy, sourcing, fair representation and how our newsroom reviews and publishes stories.",
  path: POLICY_PATHS.editorial,
  keywords: [
    "editorial policy",
    "journalism standards",
    "The Infotik editorial standards",
    "newsroom policy",
  ],
});

export default function EditorialPolicyPage() {
  return (
    <main className="site-main">
      <div className="container">
        <article className="static-page prose">
          <span className="listing-header__eyebrow">Standards</span>
          <h1>Editorial Policy</h1>
          <p>Last updated: December 2026</p>
          <p>
            The Infotik publishes news, analysis and investigations for readers in Bangladesh and around
            the world. This policy explains the standards our editors and reporters apply to every story.
          </p>

          <h2>Independence and integrity</h2>
          <p>
            Editorial decisions are made by our newsroom, not by advertisers, political parties or
            outside sponsors. We disclose conflicts of interest when they are relevant to a story and do
            not accept payment in exchange for coverage.
          </p>

          <h2>Accuracy and sourcing</h2>
          <p>
            We verify facts before publication, attribute information to named sources where possible and
            seek comment from people or organisations at the centre of a story. Headlines, summaries and
            images must accurately reflect the underlying reporting.
          </p>

          <h2>Review and publishing</h2>
          <p>
            Stories move through a newsroom workflow of drafting, editorial review, approval and
            publishing. Editors review submissions for accuracy, fairness, legal risk and clarity before a
            story goes live. Corrections and updates are handled under our{" "}
            <Link href={POLICY_PATHS.corrections}>corrections policy</Link>.
          </p>

          <h2>Fact-checking</h2>
          <p>
            Claims, data and quotations are checked against primary sources, official records and reliable
            experts. Read how we do this in our{" "}
            <Link href={POLICY_PATHS.factChecking}>fact-checking policy</Link>.
          </p>

          <h2>Comments and reader contributions</h2>
          <p>
            Reader comments are moderated to keep discussions civil and free from abuse, spam or
            misinformation. Submitting a comment or news tip does not guarantee publication.
          </p>

          <h2>Generative AI</h2>
          <p>
            Our journalists remain responsible for everything we publish. We do not publish AI-generated
            text or images as reported journalism, and any use of automation in research or production is
            reviewed by an editor before publication.
          </p>

          <h2>Contact</h2>
          <p>
            Questions about editorial standards? <Link href="/contact">Contact the newsroom</Link>.
          </p>
        </article>
      </div>
    </main>
  );
}
