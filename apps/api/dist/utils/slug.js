"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RESERVED_SLUGS = void 0;
exports.transliterateBengali = transliterateBengali;
exports.slugify = slugify;
exports.isValidSlug = isValidSlug;
exports.isReservedSlug = isReservedSlug;
exports.generateUniqueArticleSlug = generateUniqueArticleSlug;
exports.assertCategorySlugAvailable = assertCategorySlugAvailable;
exports.generateUniqueCategorySlug = generateUniqueCategorySlug;
exports.generateUniqueTagSlug = generateUniqueTagSlug;
/**
 * Root-level slugs used by the public site. Articles and categories share the root
 * namespace, so these may never be used by either entity.
 */
exports.RESERVED_SLUGS = new Set([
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
const BENGALI_MAP = {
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
function transliterateBengali(input) {
    return Array.from(input)
        .map((char) => BENGALI_MAP[char] ?? char)
        .join("");
}
/**
 * Slug policy: ASCII transliterated slugs. Bengali titles are transliterated to Latin
 * (e.g. বাংলাদেশ -> bangladesh) so URLs remain readable, canonical and redirect-friendly.
 */
function slugify(input) {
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
function isValidSlug(slug) {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 1 && slug.length <= 120;
}
function isReservedSlug(slug) {
    return exports.RESERVED_SLUGS.has(slug.toLowerCase());
}
async function slugTaken(db, slug, excludeArticleId, excludeCategoryId) {
    if (isReservedSlug(slug))
        return true;
    const [article, category, history] = await Promise.all([
        db.article.findUnique({ where: { slug }, select: { id: true } }),
        db.category.findUnique({ where: { slug }, select: { id: true } }),
        db.articleSlugHistory.findUnique({ where: { slug }, select: { id: true } }),
    ]);
    if (article && article.id !== excludeArticleId)
        return true;
    if (category && category.id !== excludeCategoryId)
        return true;
    if (history) {
        const owner = await db.articleSlugHistory.findUnique({ where: { slug }, select: { articleId: true } });
        if (owner && owner.articleId !== excludeArticleId)
            return true;
    }
    return false;
}
/**
 * Article slugs silently get a numeric suffix when duplicated (technology-news-2, -3 ...).
 */
async function generateUniqueArticleSlug(db, desired, excludeArticleId) {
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
async function assertCategorySlugAvailable(db, slug, excludeCategoryId) {
    if (!isValidSlug(slug) || isReservedSlug(slug)) {
        throw new Error(`Slug "${slug}" is reserved or invalid`);
    }
    const taken = await slugTaken(db, slug, undefined, excludeCategoryId);
    if (taken)
        throw new Error(`Slug "${slug}" is already in use`);
}
/**
 * When a category name is supplied without a slug, pick the first free suffix
 * so categories never collide with articles or other categories.
 */
async function generateUniqueCategorySlug(db, desired) {
    const base = slugify(desired) || "category";
    let candidate = base;
    let counter = 1;
    while (await slugTaken(db, candidate)) {
        counter += 1;
        candidate = `${base}-${counter}`;
    }
    return candidate;
}
async function generateUniqueTagSlug(db, desired, excludeTagId) {
    const base = slugify(desired) || "tag";
    let candidate = base;
    let counter = 1;
    while (true) {
        const existing = await db.tag.findUnique({ where: { slug: candidate }, select: { id: true } });
        if (!existing || existing.id === excludeTagId)
            return candidate;
        counter += 1;
        candidate = `${base}-${counter}`;
    }
}
//# sourceMappingURL=slug.js.map