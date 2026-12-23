import { Router } from "express";
import { ArticleStatus, Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import {
  AUTHOR_ROLES,
  authenticate,
  optionalAuth,
  requireRole,
  STAFF_ROLES,
} from "../../middlewares/auth";
import { validateBody } from "../../middlewares/validate";
import { createNotification, writeAudit } from "../../utils/audit";
import { AppError, forbidden, notFound } from "../../utils/errors";
import { getPagination, paginationMeta, sendSuccess } from "../../utils/http";
import {
  articleInclude,
  articleOrderBy,
  buildArticleWhere,
  canManageArticle,
  createArticle,
  getPublishedArticleBySlugOrId,
  mapArticle,
  mapArticleListItem,
  transitionArticleStatus,
  updateArticle,
} from "./article.service";
import { createHash } from "node:crypto";

const router = Router();

const tagInput = z.union([
  z.string().trim().min(1).max(60),
  z.object({ id: z.string().optional(), name: z.string().trim().min(1).max(60).optional() }),
]);

const nullableUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().url().max(500).nullable().optional()
);

const createArticleSchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: z.string().trim().max(150).optional(),
  excerpt: z.string().trim().max(600).nullable().optional(),
  content: z.string().min(10).max(300_000),
  categoryId: z.string().min(1),
  coverImageId: z.string().min(1).nullable().optional(),
  tags: z.array(tagInput).max(25).optional(),
  seoTitle: z.string().trim().max(120).nullable().optional(),
  seoDescription: z.string().trim().max(220).nullable().optional(),
  canonicalUrl: nullableUrl,
  isBreaking: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  status: z.nativeEnum(ArticleStatus).optional(),
});

const updateArticleSchema = createArticleSchema
  .omit({ status: true })
  .partial()
  .strict();

// GET /api/articles/breaking
router.get("/breaking", async (_req, res) => {
  const limit = Math.min(Number(_req.query.limit) || 5, 20);
  const articles = await prisma.article.findMany({
    where: { status: ArticleStatus.PUBLISHED, isBreaking: true },
    orderBy: [{ publishedAt: "desc" }],
    take: limit,
    include: articleInclude,
  });
  sendSuccess(res, articles.map(mapArticleListItem));
});

// GET /api/articles/trending
router.get("/trending", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 6, 20);
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const articles = await prisma.article.findMany({
    where: { status: ArticleStatus.PUBLISHED, publishedAt: { gte: since } },
    orderBy: [{ views: { _count: "desc" } }, { viewCount: "desc" }, { publishedAt: "desc" }],
    take: limit,
    include: articleInclude,
  });
  sendSuccess(res, articles.map(mapArticleListItem));
});

// GET /api/articles/most-read
router.get("/most-read", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 5, 20);
  const articles = await prisma.article.findMany({
    where: { status: ArticleStatus.PUBLISHED },
    orderBy: [{ viewCount: "desc" }, { publishedAt: "desc" }],
    take: limit,
    include: articleInclude,
  });
  sendSuccess(res, articles.map(mapArticleListItem));
});

// GET /api/articles — public list, or admin listing for staff (scope=admin / status / mine)
router.get("/", optionalAuth, async (req, res) => {
  const { page, limit, skip, take } = getPagination(req.query as Record<string, unknown>, {
    page: 1,
    limit: 12,
  });
  const q = req.query as Record<string, string | undefined>;

  const where = buildArticleWhere(
    {
      category: q.category?.trim() || undefined,
      tag: q.tag?.trim() || undefined,
      author: q.author?.trim() || undefined,
      q: q.q?.trim() || undefined,
      status: q.status && q.status !== "ALL" ? q.status : undefined,
      mine: q.mine === "true" || q.mine === "1",
      scope: q.scope,
      featured: q.featured === "true" || q.featured === "1",
    },
    req.user
  );

  const orderBy = articleOrderBy(q.sort);

  const [total, articles] = await Promise.all([
    prisma.article.count({ where }),
    prisma.article.findMany({ where, orderBy, skip, take, include: articleInclude }),
  ]);

  sendSuccess(res, articles.map(mapArticleListItem), paginationMeta(total, page, limit));
});

// GET /api/articles/id/:id — authenticated preview/edit (staff or article owner)
router.get("/id/:id", authenticate, async (req, res) => {
  const article = await prisma.article.findUnique({
    where: { id: String(req.params.id) },
    include: articleInclude,
  });
  if (!article) throw notFound("Article");
  const user = req.user!;
  const staff = STAFF_ROLES.includes(user.role);
  if (!staff && article.authorId !== user.id) throw forbidden("You cannot access this article");
  sendSuccess(res, mapArticle(article));
});

// GET /api/articles/:slug — public article detail (also resolves slug history)
router.get("/:slug", optionalAuth, async (req, res) => {
  const found = await getPublishedArticleBySlugOrId(String(req.params.slug));
  if (!found) throw notFound("Article");

  const { article, canonicalSlug, redirected } = found;

  const track = req.query.track !== "0";
  if (track) {
    // Register view
    const ip = req.ip || req.socket.remoteAddress || "";
    const ipHash = ip ? createHash("sha256").update(ip).digest("hex").slice(0, 32) : null;
    void prisma
      .$transaction([
        prisma.article.update({ where: { id: article.id }, data: { viewCount: { increment: 1 } } }),
        prisma.articleView.create({ data: { articleId: article.id, userId: req.user?.id ?? null, ipHash } }),
      ])
      .catch((error) => console.error("[article] failed to record view", error));
  }

  const [related, prevArticle, nextArticle] = await Promise.all([
    prisma.article.findMany({
      where: {
        status: ArticleStatus.PUBLISHED,
        categoryId: article.categoryId,
        id: { not: article.id },
      },
      orderBy: [{ publishedAt: "desc" }],
      take: 3,
      include: articleInclude,
    }),
    prisma.article.findFirst({
      where: {
        status: ArticleStatus.PUBLISHED,
        id: { not: article.id },
        publishedAt: { lt: article.publishedAt ?? article.createdAt },
      },
      orderBy: { publishedAt: "desc" },
      select: { slug: true, title: true },
    }),
    prisma.article.findFirst({
      where: {
        status: ArticleStatus.PUBLISHED,
        id: { not: article.id },
        publishedAt: { gt: article.publishedAt ?? article.createdAt },
      },
      orderBy: { publishedAt: "asc" },
      select: { slug: true, title: true },
    }),
  ]);

  const mapped = mapArticle(article);
  sendSuccess(res, {
    ...mapped,
    viewCount: mapped.viewCount + (track ? 1 : 0),
    canonicalSlug,
    redirected,
    related: related.map(mapArticleListItem),
    prevArticle,
    nextArticle,
  });
});

// POST /api/articles
router.post("/", authenticate, requireRole(...AUTHOR_ROLES), validateBody(createArticleSchema), async (req, res) => {
  const article = await createArticle(req.user!, req.body);
  await writeAudit({
    req,
    action: "ARTICLE_CREATE",
    entityType: "Article",
    entityId: article.id,
    newData: { title: article.title, slug: article.slug, status: article.status },
  });
  sendSuccess(res, mapArticle(article), undefined, 201);
});

// PATCH /api/articles/:id
router.patch("/:id", authenticate, requireRole(...AUTHOR_ROLES), validateBody(updateArticleSchema), async (req, res) => {
  const before = await prisma.article.findUnique({
    where: { id: String(req.params.id) },
    select: { title: true, slug: true, status: true, categoryId: true, excerpt: true },
  });
  if (!before) throw notFound("Article");
  const article = await updateArticle(req.user!, String(req.params.id), req.body);
  await writeAudit({
    req,
    action: "ARTICLE_UPDATE",
    entityType: "Article",
    entityId: article.id,
    oldData: before,
    newData: { title: article.title, slug: article.slug, status: article.status, categoryId: article.categoryId },
  });
  sendSuccess(res, mapArticle(article));
});

// PATCH /api/articles/:id/status
router.patch(
  "/:id/status",
  authenticate,
  validateBody(
    z.object({
      status: z.nativeEnum(ArticleStatus),
      note: z.string().trim().max(500).optional(),
    })
  ),
  async (req, res) => {
    const { status, note } = req.body as { status: ArticleStatus; note?: string };
    const before = await prisma.article.findUnique({
      where: { id: String(req.params.id) },
      select: { status: true, title: true },
    });
    if (!before) throw notFound("Article");
    const article = await transitionArticleStatus(req.user!, String(req.params.id), status, note);
    await writeAudit({
      req,
      action: "ARTICLE_STATUS_CHANGE",
      entityType: "Article",
      entityId: article.id,
      oldData: { status: before.status },
      newData: { status: article.status, note: note ?? null },
    });
    sendSuccess(res, mapArticle(article));
  }
);

// DELETE /api/articles/:id
router.delete("/:id", authenticate, requireRole(...AUTHOR_ROLES), async (req, res) => {
  const article = await prisma.article.findUnique({
    where: { id: String(req.params.id) },
    select: { id: true, title: true, slug: true, status: true, authorId: true },
  });
  if (!article) throw notFound("Article");

  const user = req.user!;
  const isAdmin = user.role === Role.ADMIN || user.role === Role.SUPER_ADMIN;
  const ownerDeletable = user.id === article.authorId && ([ArticleStatus.DRAFT, ArticleStatus.REJECTED] as ArticleStatus[]).includes(article.status);

  if (article.status === ArticleStatus.PUBLISHED) {
    if (!isAdmin) throw forbidden("Published articles can only be deleted by an administrator");
  } else if (!isAdmin && !ownerDeletable) {
    throw forbidden("You cannot delete this article");
  }

  await prisma.article.delete({ where: { id: article.id } });
  await writeAudit({
    req,
    action: "ARTICLE_DELETE",
    entityType: "Article",
    entityId: article.id,
    oldData: article,
  });
  sendSuccess(res, { message: "Article deleted", id: article.id });
});

export default router;
