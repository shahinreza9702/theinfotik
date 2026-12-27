import type { Metadata } from "next";
import { buildStaticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildStaticPageMetadata({
  title: "Contact",
  description:
    "Contact The Infotik for news tips, corrections, advertising and general enquiries.",
  path: "/contact",
  keywords: ["Contact The Infotik", "news tips", "corrections", "advertising"],
});

export default function ContactPage() {
  return (
    <main className="site-main">
      <div className="container">
        <article className="static-page prose">
          <span className="listing-header__eyebrow">Contact</span>
          <h1>Get in touch with TheInfoTik</h1>
          <p>
            We welcome news tips, corrections, story ideas and partnership enquiries. Our editorial team reads
            every message.
          </p>
          <h2>Newsroom</h2>
          <p>
            Email: <a href="mailto:news@theinfotik.example">news@theinfotik.example</a>
            <br />
            Phone: <a href="tel:+880210000000">+880 2 1000 0000</a>
          </p>
          <h2>Office</h2>
          <address>
            14 Dhanmondi Avenue
            <br />
            Dhaka 1209
            <br />
            Bangladesh
          </address>
          <h2>Send a message</h2>
          <p>
            Use the button below to open your email client. Please include your name, contact details and as much
            context as possible — especially for time-sensitive news tips.
          </p>
          <p>
            <a
              className="btn btn--primary"
              href="mailto:news@theinfotik.example?subject=Enquiry%20for%20TheInfoTik"
            >
              Email the newsroom
            </a>
          </p>
        </article>
      </div>
    </main>
  );
}
