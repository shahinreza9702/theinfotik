import { Prisma, PrismaClient } from "@prisma/client";

/**
 * Root-level slugs used by the public site. Articles and categories share the root
 * namespace, so these may never be used by either entity.
 */
export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "login",
  "register",
  "search",
  "tag",
  "author",
  "about",
  "contact",
  "privacy",
  "terms",
  "sitemap.xml",
  "robots.txt",
  "favicon.ico",
  // static public pages
  "latest",
  "featured",
  // existing / future static pages
  "account",
  "dashboard",
  "newsletter",
]);

const BENGALI_MAP: Record<string, string> = {
  "অ": "o", "আ": "a", "ই": "i", "ঈ": "i", "উ": "u", "ঊ": "u", "ঋ": "ri", "এ": "e", "ঐ": "oi", "ও": "o", "ঔ": "ou",
  "ক": "k", "খ": "kh", "গ": "g", "ঘ": "gh", "ঙ": "ng",
  "চ": "ch", "ছ": "chh", "জ": "j", "ঝ": "jh", "ঞ": "n",
  "ট": "t", "ঠ": "th", "ড": "d", "ঢ": "dh", "ণ": "n",
  "ত": "t", "থ": "th", "দ": "d", "ধ": "dh", "ন": "n",
  "প": "p", "ফ": "ph", "ব": "b", "ভ": "bh", "ম": "m",
  "য": "j", "র": "r", "ল": "l", "শ": "sh", "ষ": "sh", "স": "s", "হ": "h",
  "ড়": "r", "ঢ়": "rh", "য়": "y", "ৎ": "t", "ং": "ng", "ঃ": "h", "ঁ": "",
  "া": "a", "ি": "i", "ী": "i", "ু": "u", "ূ": "u", "ृ": "ri", "ে": "e", "ৈ": "oi", "ো": "o", "ৌ": "ou", "্": "",
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4", "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};

/** Transliterate Bengali text to Latin characters so slugs stay ASCII and URL-safe. */
export function transliterateBengali(input: string): string {
  return Array.from(input)
    .map((char) => BENGALI_MAP[char] ?? char)
    .join("");
}

/**
 * Slug policy: ASCII transliterated slugs. Bengali titles are transliterated to Latin
 * (e.g. বাংলাদেশ -> bangladesh) so URLs remain readable, canonical and redirect-friendly.
 */
export function slugify(input: string): string {
  const transliterated = transliterateBengali(input.normalize("NFKD"));
  return transliterated
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 120)
    .replace(/-+$/g, "");
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 1 && slug.length <= 120;
}

export function isReservedSlug(slug: string): boolean {
  return RESERVED_SLUGS.has(slug.toLowerCase());
}

type Db = PrismaClient | Prisma.TransactionClient;

async function slugTaken(db: Db, slug: string, excludeArticleId?: string, excludeCategoryId?: string) {
  if (isReservedSlug(slug)) return true;
  const [article, category, history] = await Promise.all([
    db.article.findUnique({ where: { slug }, select: { id: true } }),
    db.category.findUnique({ where: { slug }, select: { id: true } }),
    db.articleSlugHistory.findUnique({ where: { slug }, select: { id: true } }),
  ]);
  if (article && article.id !== excludeArticleId) return true;
  if (category && category.id !== excludeCategoryId) return true;
  if (history) {
    const owner = await db.articleSlugHistory.findUnique({ where: { slug }, select: { articleId: true } });
    if (owner && owner.articleId !== excludeArticleId) return true;
  }
  return false;
}

/**
 * Article slugs silently get a numeric suffix when duplicated (technology-news-2, -3 ...).
 */
export async function generateUniqueArticleSlug(
  db: Db,
  desired: string,
  excludeArticleId?: string
): Promise<string> {
  const base = slugify(desired) || "article";
  let candidate = base;
  let counter = 1;
  while (await slugTaken(db, candidate, excludeArticleId)) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }
  return candidate;
}

/**
 * Category slugs must be globally unique with articles/categories and must not be reserved.
 * Throws a 409-friendly Error if the requested slug is unavailable.
 */
export async function assertCategorySlugAvailable(
  db: Db,
  slug: string,
  excludeCategoryId?: string
): Promise<void> {
  if (!isValidSlug(slug) || isReservedSlug(slug)) {
    throw new Error(`Slug "${slug}" is reserved or invalid`);
  }
  const taken = await slugTaken(db, slug, undefined, excludeCategoryId);
  if (taken) throw new Error(`Slug "${slug}" is already in use`);
}

/**
 * When a category name is supplied without a slug, pick the first free suffix
 * so categories never collide with articles or other categories.
 */
export async function generateUniqueCategorySlug(db: Db, desired: string): Promise<string> {
  const base = slugify(desired) || "category";
  let candidate = base;
  let counter = 1;
  while (await slugTaken(db, candidate)) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }
  return candidate;
}

export async function generateUniqueTagSlug(db: Db, desired: string, excludeTagId?: string): Promise<string> {
  const base = slugify(desired) || "tag";
  let candidate = base;
  let counter = 1;
  while (true) {
    const existing = await db.tag.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!existing || existing.id === excludeTagId) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}
