/**
 * One-time, idempotent migration for legacy Mongoose-era documents.
 *
 * Older versions of the site wrote `articles` and `categories` with camelCase
 * fields (`createdAt`, `order`, ...) and a BlockNote-style `content` object.
 * The current Prisma schema uses mapped snake_case fields and expects article
 * content to be an HTML string. Prisma cannot read documents that still carry
 * the legacy shape, which surfaced in the admin panel as query failures.
 *
 * This script only adds/patches the canonical fields and keeps the original
 * legacy fields untouched for reference. It never deletes documents.
 *
 * Run from apps/api: npm run db:migrate-legacy
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../src/database/prisma";

type RawDoc = Record<string, unknown>;

function asDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof value === "object" && "$date" in (value as Record<string, unknown>)) {
    return asDate((value as { $date?: unknown }).$date);
  }
  return null;
}

function ejsonDate(date: Date): { $date: string } {
  return { $date: date.toISOString() };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Convert a BlockNote-like blocks payload into safe HTML. */
function blocksToHtml(content: unknown): string {
  if (!content || typeof content !== "object") return "";
  const blocks = (content as { blocks?: unknown }).blocks;
  if (!Array.isArray(blocks)) return "";
  const html: string[] = [];

  for (const rawBlock of blocks) {
    if (!rawBlock || typeof rawBlock !== "object") continue;
    const block = rawBlock as { type?: unknown; data?: { text?: unknown; level?: unknown } };
    const text = typeof block.data?.text === "string" ? escapeHtml(block.data.text) : "";
    if (!text) continue;
    const type = typeof block.type === "string" ? block.type : "paragraph";
    if (type === "heading") {
      const level = Number(block.data?.level);
      const tag = level >= 1 && level <= 4 ? `h${level}` : "h2";
      html.push(`<${tag}>${text}</${tag}>`);
    } else if (type === "quote") {
      html.push(`<blockquote>${text}</blockquote>`);
    } else if (type === "bulletListItem" || type === "checkListItem") {
      html.push(`<ul><li>${text}</li></ul>`);
    } else if (type === "numberedListItem") {
      html.push(`<ol><li>${text}</li></ol>`);
    } else {
      html.push(`<p>${text}</p>`);
    }
  }
  return html.join("\n");
}

function cleanExcerpt(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !value.trim()) return fallback.slice(0, 300);
  // Old seed content sometimes appended JSON fragments to the excerpt.
  const cleaned = value.replace(/",\s*"[\s\S]*$/, "").trim();
  return cleaned.slice(0, 600);
}

function objectId(value: unknown): string | null {
  if (typeof value === "string" && /^[a-f0-9]{24}$/i.test(value)) return value;
  if (value && typeof value === "object" && "$oid" in value) {
    const oid = (value as { $oid?: unknown }).$oid;
    if (typeof oid === "string" && /^[a-f0-9]{24}$/i.test(oid)) return oid;
  }
  return null;
}

async function rawFind(collection: string, filter: Record<string, unknown>): Promise<RawDoc[]> {
  const result = (await prisma.$runCommandRaw({
    find: collection,
    filter,
    limit: 500,
  } as Prisma.InputJsonObject)) as unknown as { cursor?: { firstBatch?: RawDoc[] } };
  return result.cursor?.firstBatch ?? [];
}

async function rawUpdate(collection: string, filter: Record<string, unknown>, update: Record<string, unknown>) {
  await prisma.$runCommandRaw({
    update: collection,
    updates: [{ q: filter, u: update }],
  } as Prisma.InputJsonObject);
}

async function migrateCategories(): Promise<number> {
  const legacy = await rawFind("categories", {
    $or: [{ sort_order: { $exists: false } }, { created_at: { $exists: false } }, { updated_at: { $exists: false } }],
  });

  let count = 0;
  for (const doc of legacy) {
    const id = objectId(doc._id);
    if (!id) continue;
    const created = asDate(doc.createdAt) ?? asDate(doc.created_at) ?? new Date();
    const updated = asDate(doc.updatedAt) ?? asDate(doc.updated_at) ?? created;
    const parentId = objectId(doc.parentId ?? doc.parent);
    const imageId = objectId(doc.imageId ?? doc.image);

    const set: Record<string, unknown> = {
      sort_order: typeof doc.sortOrder === "number" ? doc.sortOrder : typeof doc.order === "number" ? doc.order : 0,
      is_active: typeof doc.isActive === "boolean" ? doc.isActive : typeof doc.is_active === "boolean" ? doc.is_active : true,
      created_at: ejsonDate(created),
      updated_at: ejsonDate(updated),
    };
    if (parentId) set.parent_id = { $oid: parentId };
    if (imageId) set.image_id = { $oid: imageId };

    await rawUpdate("categories", { _id: { $oid: id } }, { $set: set });
    count += 1;
  }
  return count;
}

async function migrateArticles(): Promise<number> {
  const legacy = await rawFind("articles", {
    $or: [
      { content: { $not: { $type: "string" } } },
      { category_id: { $exists: false } },
      { author_id: { $exists: false } },
      { created_at: { $exists: false } },
    ],
  });

  const admin = await prisma.user.findFirst({
    where: { role: "SUPER_ADMIN" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  const fallbackAuthor =
    admin ??
    (await prisma.user.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } }));

  let count = 0;
  for (const doc of legacy) {
    const id = objectId(doc._id);
    if (!id) continue;

    const existingCategoryId = objectId(doc.categoryId ?? doc.category_id ?? doc.category);
    let categoryId = existingCategoryId;
    if (categoryId) {
      const categoryExists = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
      if (!categoryExists) categoryId = null;
    }
    if (!categoryId) {
      const firstCategory = await prisma.category.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
      categoryId = firstCategory?.id ?? null;
    }
    if (!categoryId) {
      console.warn(`[migrate] skipping article ${id}: no category available`);
      continue;
    }

    let authorId = objectId(doc.authorId ?? doc.author_id ?? (Array.isArray(doc.authors) ? doc.authors[0] : null));
    if (authorId) {
      const authorExists = await prisma.user.findUnique({ where: { id: authorId }, select: { id: true } });
      if (!authorExists) authorId = null;
    }
    authorId = authorId ?? fallbackAuthor?.id ?? null;
    if (!authorId) {
      console.warn(`[migrate] skipping article ${id}: no author available`);
      continue;
    }

    const content =
      typeof doc.content === "string" ? doc.content : blocksToHtml(doc.content);
    if (!content.trim()) continue;

    const seo = (doc.seo && typeof doc.seo === "object" ? doc.seo : {}) as Record<string, unknown>;
    const statistics = (doc.statistics && typeof doc.statistics === "object" ? doc.statistics : {}) as Record<string, unknown>;
    const rawStatus = String(doc.status ?? "DRAFT").toUpperCase();
    const validStatuses = new Set(["DRAFT", "PENDING_REVIEW", "APPROVED", "REJECTED", "PUBLISHED", "ARCHIVED"]);
    const status = validStatuses.has(rawStatus) ? rawStatus : "DRAFT";

    const created = asDate(doc.createdAt) ?? asDate(doc.created_at) ?? new Date();
    const updated = asDate(doc.updatedAt) ?? asDate(doc.updated_at) ?? created;
    const published = asDate(doc.publishedAt) ?? (status === "PUBLISHED" ? created : null);

    const excerpt = cleanExcerpt(
      doc.excerpt,
      content.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
    );
    const plainTitle = typeof doc.title === "string" && doc.title.trim() ? doc.title.trim() : "Untitled article";
    const slug =
      typeof doc.slug === "string" && doc.slug.trim()
        ? doc.slug.trim()
        : `${plainTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "article"}-${id.slice(-6)}`;

    const set: Record<string, unknown> = {
      title: plainTitle,
      slug,
      excerpt,
      content,
      category_id: { $oid: categoryId },
      author_id: { $oid: authorId },
      reviewer_id: { $oid: authorId },
      status,
      published_at: published ? ejsonDate(published) : null,
      is_featured: Boolean(doc.isFeatured ?? doc.is_featured),
      is_breaking: Boolean(doc.isBreaking ?? doc.is_breaking),
      seo_title: typeof seo.metaTitle === "string" ? seo.metaTitle : null,
      seo_description: typeof seo.metaDescription === "string" ? seo.metaDescription : null,
      canonical_url: typeof seo.canonicalUrl === "string" && seo.canonicalUrl ? seo.canonicalUrl : null,
      view_count: typeof statistics.views === "number" ? statistics.views : Number(doc.viewCount ?? 0) || 0,
      created_at: ejsonDate(created),
      updated_at: ejsonDate(updated),
    };

    await rawUpdate("articles", { _id: { $oid: id } }, { $set: set });
    count += 1;
  }
  return count;
}

async function main() {
  const categories = await migrateCategories();
  const articles = await migrateArticles();
  console.log(`[migrate] normalized ${categories} category document(s) and ${articles} article document(s)`);
}

main()
  .catch((error) => {
    console.error("[migrate] failed:", error instanceof Error ? error.name : "unknown error");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect().catch(() => undefined);
  });
