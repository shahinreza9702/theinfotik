import { Router } from "express";
import { ArticleStatus, Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import { ADMIN_ROLES, AUTHOR_ROLES, authenticate, optionalAuth, requireRole, STAFF_ROLES } from "../../middlewares/auth";
import { validateBody } from "../../middlewares/validate";
import { writeAudit } from "../../utils/audit";
import { AppError, conflict, notFound } from "../../utils/errors";
import { getPagination, paginationMeta, sendSuccess } from "../../utils/http";
import { plainText } from "../../utils/sanitize";
import { generateUniqueTagSlug, isValidSlug, slugify } from "../../utils/slug";
import { articleInclude, articleOrderBy, mapArticleListItem } from "../articles/article.service";

const router = Router();

const tagInclude = { _count: { select: { articles: true } } } satisfies Prisma.TagInclude;

function mapTag(tag: Prisma.TagGetPayload<{ include: typeof tagInclude }>) {
  return {
    id: tag.id,
    name: tag.name,
    slug: tag.slug,
    description: tag.description,
    articleCount: tag._count.articles,
    createdAt: tag.createdAt,
    updatedAt: tag.updatedAt,
  };
}

const createTagSchema = z.object({
  name: z.string().trim().min(1).max(60),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(500).nullable().optional(),
});

const updateTagSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    slug: z.string().trim().max(80).optional(),
    description: z.string().trim().max(500).nullable().optional(),
  })
  .strict();

// GET /api/tags/suggestions?q=term — case-insensitive tag autocomplete
router.get("/suggestions", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 20);

  if (!q) {
    const popular = await prisma.tag.findMany({
      orderBy: { articles: { _count: "desc" } },
      take: limit,
      include: tagInclude,
    });
    sendSuccess(res, popular.map(mapTag));
    return;
  }

  const tags = await prisma.tag.findMany({
    where: { name: { contains: q, mode: "insensitive" } },
    include: tagInclude,
    take: 50,
    orderBy: { name: "asc" },
  });

  const lower = q.toLowerCase();
  const sorted = tags.sort((a, b) => {
    const aStarts = a.name.toLowerCase().startsWith(lower) ? 0 : 1;
    const bStarts = b.name.toLowerCase().startsWith(lower) ? 0 : 1;
    if (aStarts !== bStarts) return aStarts - bStarts;
    const aExact = a.name.toLowerCase() === lower ? 0 : 1;
    const bExact = b.name.toLowerCase() === lower ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    return a.name.localeCompare(b.name);
  });

  sendSuccess(res, sorted.slice(0, limit).map(mapTag));
});

// GET /api/tags — list/autocomplete for admin
router.get("/", optionalAuth, async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 200);
  const tags = await prisma.tag.findMany({
    where: q ? { name: { contains: q, mode: "insensitive" } } : undefined,
    orderBy: { name: "asc" },
    take: limit,
    include: tagInclude,
  });
  sendSuccess(res, tags.map(mapTag));
});

// GET /api/tags/id/:id — admin edit lookup
router.get("/id/:id", authenticate, requireRole(...STAFF_ROLES), async (req, res) => {
  const tag = await prisma.tag.findUnique({ where: { id: String(req.params.id) }, include: tagInclude });
  if (!tag) throw notFound("Tag");
  sendSuccess(res, mapTag(tag));
});

// GET /api/tags/:slug — tag landing page with paginated published articles
router.get("/:slug", async (req, res) => {
  const tag = await prisma.tag.findUnique({ where: { slug: String(req.params.slug) }, include: tagInclude });
  if (!tag) throw notFound("Tag");

  const { page, limit, skip, take } = getPagination(req.query as Record<string, unknown>, {
    page: 1,
    limit: 12,
  });
  const sort = typeof req.query.sort === "string" ? req.query.sort : "latest";
  const where: Prisma.ArticleWhereInput = {
    status: ArticleStatus.PUBLISHED,
    tags: { some: { tagId: tag.id } },
  };

  const [total, articles] = await Promise.all([
    prisma.article.count({ where }),
    prisma.article.findMany({ where, orderBy: articleOrderBy(sort), skip, take, include: articleInclude }),
  ]);

  sendSuccess(
    res,
    {
      tag: { ...mapTag(tag), articleCount: total },
      articles: articles.map(mapArticleListItem),
    },
    paginationMeta(total, page, limit)
  );
});

// POST /api/tags — upsert (existing tag with same normalized slug/name is returned)
router.post("/", authenticate, requireRole(...AUTHOR_ROLES), validateBody(createTagSchema), async (req, res) => {
  const input = req.body as z.infer<typeof createTagSchema>;
  const name = plainText(input.name);
  const baseSlug = slugify(input.slug || name) || "tag";

  const existing = await prisma.tag.findFirst({
    where: {
      OR: [{ slug: baseSlug }, { name: { equals: name, mode: "insensitive" } }],
    },
    include: tagInclude,
  });
  if (existing) {
    sendSuccess(res, mapTag(existing), { created: false });
    return;
  }

  let slug = baseSlug;
  if (input.slug) {
    if (!isValidSlug(slug)) throw new AppError(422, "Invalid tag slug", "VALIDATION_ERROR");
    const taken = await prisma.tag.findUnique({ where: { slug }, select: { id: true } });
    if (taken) throw conflict("This tag slug is already in use");
  } else {
    slug = await generateUniqueTagSlug(prisma, baseSlug);
  }

  const tag = await prisma.tag.create({
    data: { name, slug, description: input.description ? plainText(input.description) : null },
    include: tagInclude,
  });
  await writeAudit({
    req,
    action: "TAG_CREATE",
    entityType: "Tag",
    entityId: tag.id,
    newData: tag,
  });
  sendSuccess(res, mapTag(tag), { created: true }, 201);
});

// PATCH /api/tags/:id
router.patch("/:id", authenticate, requireRole(...STAFF_ROLES), validateBody(updateTagSchema), async (req, res) => {
  const existing = await prisma.tag.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) throw notFound("Tag");
  const input = req.body as z.infer<typeof updateTagSchema>;
  const data: Prisma.TagUpdateInput = {};

  if (input.name !== undefined) {
    const name = plainText(input.name);
    const duplicate = await prisma.tag.findFirst({
      where: { name: { equals: name, mode: "insensitive" }, id: { not: existing.id } },
      select: { id: true },
    });
    if (duplicate) throw conflict("A tag with this name already exists");
    data.name = name;
    if (input.slug === undefined) {
      data.slug = await generateUniqueTagSlug(prisma, name, existing.id);
    }
  }

  if (input.slug !== undefined) {
    const nextSlug = slugify(input.slug);
    if (!isValidSlug(nextSlug)) throw new AppError(422, "Invalid tag slug", "VALIDATION_ERROR");
    if (nextSlug !== existing.slug) {
      const taken = await prisma.tag.findUnique({ where: { slug: nextSlug }, select: { id: true } });
      if (taken && taken.id !== existing.id) throw conflict("This tag slug is already in use");
      data.slug = nextSlug;
    }
  }

  if (input.description !== undefined) {
    data.description = input.description ? plainText(input.description) : null;
  }

  const tag = await prisma.tag.update({ where: { id: existing.id }, data, include: tagInclude });
  await writeAudit({
    req,
    action: "TAG_UPDATE",
    entityType: "Tag",
    entityId: tag.id,
    oldData: existing,
    newData: tag,
  });
  sendSuccess(res, mapTag(tag));
});

// DELETE /api/tags/:id
router.delete("/:id", authenticate, requireRole(...ADMIN_ROLES, Role.EDITOR), async (req, res) => {
  const existing = await prisma.tag.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) throw notFound("Tag");
  await prisma.$transaction([
    prisma.articleTag.deleteMany({ where: { tagId: existing.id } }),
    prisma.tag.delete({ where: { id: existing.id } }),
  ]);
  await writeAudit({
    req,
    action: "TAG_DELETE",
    entityType: "Tag",
    entityId: existing.id,
    oldData: existing,
  });
  sendSuccess(res, { message: "Tag deleted", id: existing.id });
});

export default router;
