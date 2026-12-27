import type { Metadata } from "next";
import Link from "next/link";
import { buildStaticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildStaticPageMetadata({
  title: "About Us",
  description:
    "Learn about The Infotik - an independent digital news magazine covering technology, business, politics, sports, science and culture.",
  path: "/about",
  keywords: ["About The Infotik", "independent journalism", "Bangladesh news", "digital magazine"],
});

export default function AboutPage() {
  return (
    <main className="site-main">
      <div className="container">
        <article className="static-page prose">
          <span className="listing-header__eyebrow">About Us</span>
          <h1>Independent journalism for a connected Bangladesh</h1>
          <p>
            TheInfoTik is a digital magazine built to make sense of the news that shapes everyday life. From
            technology and business to politics, sports, science and culture, our writers and editors work to
            deliver clear, accurate and useful reporting from Bangladesh and around the world.
          </p>
          <h2>What we cover</h2>
          <ul>
            <li>Technology, artificial intelligence and the startup ecosystem</li>
            <li>Business, markets and the economy</li>
            <li>National politics, policy and public affairs</li>
            <li>Sports, including cricket and football</li>
            <li>Science, climate and innovation</li>
            <li>Lifestyle, food and culture</li>
          </ul>
          <h2>How we work</h2>
          <p>
            Every story goes through an editorial workflow — drafting, review, approval and publishing — so that
            readers get verified information. Our editorial team reviews submissions, checks sources and corrects
            errors promptly. Reader comments are moderated to keep conversations respectful.
          </p>
          <h2>Our team</h2>
          <p>
            TheInfoTik is run by a small team of editors, reporters, moderators and administrators. You can learn
            more about our writers on their author pages linked from every article.
          </p>
          <p>
            Have a story idea or feedback? <Link href="/contact">Get in touch</Link>. You can also read
            our <Link href="/editorial-policy">editorial policy</Link>,{" "}
            <Link href="/fact-checking-policy">fact-checking policy</Link> and{" "}
            <Link href="/corrections-policy">corrections policy</Link>.
          </p>
        </article>
      </div>
    </main>
  );
}
