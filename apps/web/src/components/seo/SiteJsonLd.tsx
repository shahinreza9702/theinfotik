import {
  organizationJsonLd,
  safeJsonLd,
  websiteJsonLd,
} from "@/lib/seo";

/**
 * Site-wide Organization + WebSite (with SearchAction) structured data.
 * Rendered from the root layout so every page carries the same entity graph.
 */
export default function SiteJsonLd() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationJsonLd()) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd()) }}
      />
    </>
  );
}
