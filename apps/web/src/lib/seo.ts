import type { Metadata } from "next";

/**
 * Central SEO / GEO configuration and helpers.
 *
 * Keep all canonical site URLs, default social metadata and structured-data
 * builders in one place so every public route emits consistent signals.
 */

export const SITE_NAME = "The Infotik";
export const SITE_ALTERNATE_NAMES = ["TheInfotik", "TheInfoTik"] as const;
export const SITE_LOCALE = "en_US";
export const SITE_LANGUAGE = "en";
export const SITE_TITLE_DEFAULT = "The Infotik — Latest News, Analysis & Investigations";
export const SITE_DESCRIPTION =
  "Breaking news, in-depth analysis and reporting from Bangladesh and around the world — technology, business, politics, sports, science, culture and more from The Infotik.";
export const SITE_KEYWORDS = [
  "The Infotik",
  "TheInfotik",
  "Bangladesh news",
  "world news",
  "breaking news",
  "latest news",
  "technology",
  "business",
  "politics",
  "sports",
  "science",
  "culture",
  "analysis",
];
export const SITE_EMAIL = "news@theinfotik.example";
export const SITE_PHONE = "+880 2 1000 0000";
export const SITE_ADDRESS = {
  streetAddress: "14 Dhanmondi Avenue",
  addressLocality: "Dhaka",
  postalCode: "1209",
  addressCountry: "BD",
};
export const SITE_ADDRESS_TEXT = "14 Dhanmondi Avenue, Dhaka 1209, Bangladesh";
export const SITE_LOGO_PATH = "/icon.svg";
export const SITE_OG_IMAGE_PATH = "/opengraph-image";
export const SITE_RSS_PATH = "/rss.xml";
export const SITE_SITEMAP_PATH = "/sitemap.xml";
export const SITE_NEWS_SITEMAP_PATH = "/news-sitemap.xml";

export const POLICY_PATHS = {
  editorial: "/editorial-policy",
  factChecking: "/fact-checking-policy",
  corrections: "/corrections-policy",
} as const;

export const DEFAULT_SITE_URL = "https://theinfotik.com";

export interface SeoImage {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

export const DEFAULT_OG_IMAGE: Required<SeoImage> = {
  url: SITE_OG_IMAGE_PATH,
  width: 1200,
  height: 630,
  alt: `${SITE_NAME} — Latest News, Analysis & Investigations`,
};

export const DEFAULT_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
};

function envValue(...names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return undefined;
}

/** Canonical site origin used by metadata and absolute URLs. */
export function siteUrl(): string {
  const configured = envValue("NEXT_PUBLIC_SITE_URL");
  return (configured || DEFAULT_SITE_URL).replace(/\/+$/, "");
}

/** Turn a root-relative path into an absolute URL on the site origin. */
export function absoluteUrl(pathOrUrl: string): string {
  const value = (pathOrUrl || "").trim();
  if (!value) return siteUrl();
  if (/^https?:\/\//i.test(value)) return value;
  return `${siteUrl()}${value.startsWith("/") ? "" : "/"}${value}`;
}

/**
 * Canonical + language alternates + RSS discovery link. Every public page
 * should include the RSS alternate so feed readers and crawlers can find it.
 */
export function buildAlternates(
  canonicalPathOrUrl: string
): NonNullable<Metadata["alternates"]> {
  const url = absoluteUrl(canonicalPathOrUrl);
  return {
    canonical: url,
    languages: {
      [SITE_LANGUAGE]: url,
      "x-default": url,
    },
    types: {
      "application/rss+xml": [
        {
          url: absoluteUrl(SITE_RSS_PATH),
          title: `${SITE_NAME} RSS Feed`,
        },
      ],
    },
  };
}

export function normalizeKeywords(
  keywords?: string | string[]
): string[] {
  if (!keywords) return SITE_KEYWORDS;
  if (Array.isArray(keywords)) {
    const cleaned = keywords.map((keyword) => keyword.trim()).filter(Boolean);
    return cleaned.length > 0 ? Array.from(new Set(cleaned)) : SITE_KEYWORDS;
  }
  const cleaned = keywords
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);
  return cleaned.length > 0 ? Array.from(new Set(cleaned)) : SITE_KEYWORDS;
}

export function resolveImages(images?: SeoImage[] | null): Required<SeoImage>[] {
  const source = images && images.length > 0 ? images : [DEFAULT_OG_IMAGE];
  return source.map((image) => ({
    url: absoluteUrl(image.url),
    width: image.width ?? DEFAULT_OG_IMAGE.width,
    height: image.height ?? DEFAULT_OG_IMAGE.height,
    alt: image.alt || DEFAULT_OG_IMAGE.alt,
  }));
}

export interface SocialMetadataOptions {
  title: string;
  description: string;
  url: string;
  type?: "website" | "article" | "profile";
  images?: SeoImage[];
  article?: {
    publishedTime?: string | null;
    modifiedTime?: string | null;
    authors?: string[];
    section?: string;
    tags?: string[];
  };
  profile?: {
    username?: string;
  };
}

export function buildSocialMetadata({
  title,
  description,
  url,
  type = "website",
  images,
  article,
  profile,
}: SocialMetadataOptions): Pick<Metadata, "openGraph" | "twitter"> {
  const resolvedImages = resolveImages(images);
  const absolutePageUrl = absoluteUrl(url);

  const common = {
    title,
    description,
    url: absolutePageUrl,
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    images: resolvedImages,
  };

  const openGraph: NonNullable<Metadata["openGraph"]> =
    type === "article"
      ? {
          ...common,
          type: "article",
          publishedTime: article?.publishedTime ?? undefined,
          modifiedTime: article?.modifiedTime ?? undefined,
          authors: article?.authors,
          section: article?.section,
          tags: article?.tags,
        }
      : type === "profile"
        ? {
            ...common,
            type: "profile",
            username: profile?.username,
          }
        : {
            ...common,
            type: "website",
          };

  const twitter: NonNullable<Metadata["twitter"]> = {
    card: "summary_large_image",
    title,
    description,
    images: resolvedImages.map((image) => image.url),
  };

  return { openGraph, twitter };
}

export interface StaticPageMetadataOptions {
  /** A normal page title (template applies) or an absolute title. */
  title: string | { absolute: string };
  description: string;
  /** Root-relative path or full canonical URL. */
  path: string;
  keywords?: string | string[];
  images?: SeoImage[];
  robots?: Metadata["robots"];
  /** Override the title used in Open Graph / Twitter cards. */
  socialTitle?: string;
}

export function withSiteName(title: string): string {
  return title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
}

export function humanizeSlug(value: string): string {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  return decoded
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function buildStaticPageMetadata({
  title,
  description,
  path,
  keywords,
  images,
  robots,
  socialTitle,
}: StaticPageMetadataOptions): Metadata {
  const displayTitle = typeof title === "string" ? title : title.absolute;
  const fullTitle = withSiteName(displayTitle);

  return {
    title,
    description,
    keywords: normalizeKeywords(keywords),
    alternates: buildAlternates(path),
    ...(robots ? { robots } : {}),
    ...buildSocialMetadata({
      title: socialTitle ?? fullTitle,
      description,
      url: path,
      type: "website",
      images,
    }),
  };
}

/**
 * Safe metadata used when the content API is temporarily unavailable. The
 * page itself renders a service-unavailable notice, so it is kept out of the
 * index while still carrying useful canonical/social information.
 */
export function buildFallbackPageMetadata({
  title,
  path,
}: {
  title?: string;
  path: string;
}): Metadata {
  const displayTitle = title?.trim() || SITE_TITLE_DEFAULT;
  const isDefault = displayTitle === SITE_TITLE_DEFAULT;
  return {
    title: isDefault ? { absolute: displayTitle } : displayTitle,
    description: SITE_DESCRIPTION,
    alternates: buildAlternates(path),
    robots: { index: false, follow: true },
    ...buildSocialMetadata({
      title: withSiteName(displayTitle),
      description: SITE_DESCRIPTION,
      url: path,
      type: "website",
    }),
  };
}

/**
 * Search-engine verification tokens from environment variables. Only
 * configured providers are emitted.
 */
export function siteVerification(): Metadata["verification"] {
  const google = envValue("GOOGLE_SITE_VERIFICATION", "NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION");
  const bing = envValue("BING_SITE_VERIFICATION", "NEXT_PUBLIC_BING_SITE_VERIFICATION");
  const yandex = envValue("YANDEX_SITE_VERIFICATION", "NEXT_PUBLIC_YANDEX_SITE_VERIFICATION");
  const baidu = envValue("BAIDU_SITE_VERIFICATION", "NEXT_PUBLIC_BAIDU_SITE_VERIFICATION");
  const yahoo = envValue("YAHOO_SITE_VERIFICATION", "NEXT_PUBLIC_YAHOO_SITE_VERIFICATION");
  const facebook = envValue("FACEBOOK_DOMAIN_VERIFICATION", "NEXT_PUBLIC_FACEBOOK_DOMAIN_VERIFICATION");

  const other: Record<string, string> = {};
  if (bing) other["msvalidate.01"] = bing;
  if (baidu) other["baidu-site-verification"] = baidu;
  if (facebook) other["facebook-domain-verification"] = facebook;

  const verification: NonNullable<Metadata["verification"]> = {};
  if (google) verification.google = google;
  if (yandex) verification.yandex = yandex;
  if (yahoo) verification.yahoo = yahoo;
  if (Object.keys(other).length > 0) verification.other = other;

  return Object.keys(verification).length > 0 ? verification : undefined;
}

/** Google News sitemap is enabled by default and can be turned off via env. */
export function newsSitemapEnabled(): boolean {
  const raw = envValue(
    "GOOGLE_NEWS_SITEMAP_ENABLED",
    "NEXT_PUBLIC_GOOGLE_NEWS_SITEMAP_ENABLED"
  );
  if (!raw) return true;
  return !["0", "false", "off", "no"].includes(raw.toLowerCase());
}

/** HTML-safe JSON-LD serialization. */
export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function organizationJsonLd() {
  const base = siteUrl();
  const organizationId = `${base}/#organization`;

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": organizationId,
    name: SITE_NAME,
    alternateName: [...SITE_ALTERNATE_NAMES],
    url: `${base}/`,
    description: SITE_DESCRIPTION,
    email: SITE_EMAIL,
    telephone: SITE_PHONE,
    logo: {
      "@type": "ImageObject",
      "@id": `${base}/#logo`,
      url: absoluteUrl(SITE_LOGO_PATH),
      contentUrl: absoluteUrl(SITE_LOGO_PATH),
      width: 64,
      height: 64,
      caption: SITE_NAME,
    },
    image: { "@id": `${base}/#logo` },
    address: {
      "@type": "PostalAddress",
      ...SITE_ADDRESS,
    },
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "editorial",
        email: SITE_EMAIL,
        telephone: SITE_PHONE,
        availableLanguage: ["English"],
      },
    ],
    publishingPrinciples: absoluteUrl(POLICY_PATHS.editorial),
    ethicsPolicy: absoluteUrl(POLICY_PATHS.editorial),
    factCheckingPolicy: absoluteUrl(POLICY_PATHS.factChecking),
    correctionsPolicy: absoluteUrl(POLICY_PATHS.corrections),
  };
}

export function websiteJsonLd() {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${base}/#website`,
    name: SITE_NAME,
    alternateName: [...SITE_ALTERNATE_NAMES],
    url: `${base}/`,
    description: SITE_DESCRIPTION,
    inLanguage: SITE_LANGUAGE,
    publisher: { "@id": `${base}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${base}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  };
}

export interface ArticleJsonLdInput {
  id: string;
  title: string;
  slug: string;
  canonicalSlug?: string;
  excerpt?: string | null;
  content?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  contentType?: "ARTICLE" | "VIDEO";
  videoUrl?: string | null;
  videoProvider?: string | null;
  videoDuration?: number | null;
  author: {
    name: string;
    username: string;
    avatarUrl?: string | null;
  };
  category: {
    name: string;
    slug: string;
  };
  tags: Array<{ name: string; slug: string }>;
  imageUrl?: string | null;
  imageAlt?: string;
  coverImage?: {
    url: string;
    alt?: string;
    altText?: string | null;
    width?: number | null;
    height?: number | null;
  } | null;
}

function stripHtmlForSeo(html?: string | null): string {
  if (!html) return "";
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildArticleJsonLd(article: ArticleJsonLdInput) {
  const base = siteUrl();
  const articleUrl = absoluteUrl(`/${article.canonicalSlug || article.slug}`);
  const authorUrl = `${base}/author/${article.author.username}`;
  const categoryUrl = `${base}/${article.category.slug}`;
  const organizationId = `${base}/#organization`;
  const websiteId = `${base}/#website`;

  const headline = article.seoTitle || article.title;
  const published = article.publishedAt || article.createdAt;
  const modified = article.updatedAt || published;
  const description = article.seoDescription || article.excerpt || undefined;
  const bodyText = stripHtmlForSeo(article.content) || stripHtmlForSeo(article.excerpt);
  const wordCount = bodyText ? bodyText.split(/\s+/).filter(Boolean).length : undefined;
  const readingMinutes = wordCount ? Math.max(1, Math.ceil(wordCount / 200)) : undefined;

  const imageUrl = absoluteUrl(
    article.coverImage?.url || article.imageUrl || DEFAULT_OG_IMAGE.url
  );
  const imageAlt =
    article.coverImage?.alt ||
    article.coverImage?.altText ||
    article.imageAlt ||
    article.title;
  const keywords =
    article.tags.length > 0
      ? article.tags.map((tag) => tag.name).join(", ")
      : article.category.name;

  const publishedDate = new Date(published);
  const copyrightYear = Number.isNaN(publishedDate.getTime())
    ? undefined
    : publishedDate.getFullYear();

  const author: Record<string, unknown> = {
    "@type": "Person",
    "@id": `${authorUrl}#author`,
    name: article.author.name,
    url: authorUrl,
  };
  if (article.author.avatarUrl) {
    author.image = absoluteUrl(article.author.avatarUrl);
  }

  const isVideo = article.contentType === "VIDEO";

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": isVideo ? "VideoObject" : "NewsArticle",
    "@id": `${articleUrl}#article`,
    headline,
    alternativeHeadline:
      headline !== article.title ? article.title : undefined,
    description,
    abstract: article.excerpt || undefined,
    url: articleUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
      url: articleUrl,
    },
    image: [
      {
        "@type": "ImageObject",
        url: imageUrl,
        width: article.coverImage?.width ?? undefined,
        height: article.coverImage?.height ?? undefined,
        caption: imageAlt,
      },
    ],
    thumbnailUrl: imageUrl,
    uploadDate: published,
    datePublished: published,
    dateModified: modified,
    inLanguage: SITE_LANGUAGE,
    isAccessibleForFree: true,
    accessibilityAPI: "ARIA",
    accessibilityControl: ["fullKeyboardControl", "fullMouseControl"],
    accessibilityFeature: [
      "alternativeText",
      "readingOrder",
      "structuralNavigation",
    ],
    accessibilityHazard: "none",
    accessibilitySummary:
      isVideo
        ? "Video with captions and transcript support. Semantic headings, descriptive image alternative text, and clearly marked publication and update dates."
        : "Text-based news article with semantic headings, descriptive image alternative text, and clearly marked publication and update dates.",
    author,
    publisher: {
      "@type": "Organization",
      "@id": organizationId,
      name: SITE_NAME,
      url: `${base}/`,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl(SITE_LOGO_PATH),
        width: 64,
        height: 64,
      },
    },
    isPartOf: {
      "@type": "WebSite",
      "@id": websiteId,
      url: `${base}/`,
      name: SITE_NAME,
    },
    articleSection: article.category.name,
    keywords,
    about: {
      "@type": "Thing",
      name: article.category.name,
      url: categoryUrl,
    },
    mentions: article.tags.map((tag) => ({
      "@type": "Thing",
      name: tag.name,
      url: `${base}/tag/${tag.slug}`,
    })),
    ...(isVideo && {
      embedUrl: article.videoUrl || undefined,
      duration: article.videoDuration ? `PT${article.videoDuration}S` : undefined,
      provider: article.videoProvider
        ? {
            "@type": "Organization",
            name: article.videoProvider.charAt(0).toUpperCase() + article.videoProvider.slice(1),
          }
        : undefined,
    }),
    ...(!isVideo && {
      articleBody: bodyText || undefined,
      speakable: {
        "@type": "SpeakableSpecification",
        cssSelector: [".article-header__title", ".article-body"],
      },
      wordCount,
      timeRequired: readingMinutes ? `PT${readingMinutes}M` : undefined,
    }),
    copyrightYear,
    copyrightHolder: { "@id": organizationId },
    license: `${base}/terms`,
    isBasedOn: article.canonicalUrl || undefined,
  };

  return jsonLd;
}

export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
