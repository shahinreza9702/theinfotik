"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const validate_1 = require("../../middlewares/validate");
const audit_1 = require("../../utils/audit");
const errors_1 = require("../../utils/errors");
const http_1 = require("../../utils/http");
const article_service_1 = require("./article.service");
const node_crypto_1 = require("node:crypto");
const router = (0, express_1.Router)();
const tagInput = zod_1.z.union([
    zod_1.z.string().trim().min(1).max(60),
    zod_1.z.object({ id: zod_1.z.string().optional(), name: zod_1.z.string().trim().min(1).max(60).optional() }),
]);
const nullableUrl = zod_1.z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? null : value), zod_1.z.string().url().max(500).nullable().optional());
const createArticleSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(3).max(200),
    slug: zod_1.z.string().trim().max(150).optional(),
    excerpt: zod_1.z.string().trim().max(600).nullable().optional(),
    content: zod_1.z.string().min(10).max(300_000),
    categoryId: zod_1.z.string().min(1),
    coverImageId: zod_1.z.string().min(1).nullable().optional(),
    tags: zod_1.z.array(tagInput).max(25).optional(),
    seoTitle: zod_1.z.string().trim().max(120).nullable().optional(),
    seoDescription: zod_1.z.string().trim().max(220).nullable().optional(),
    canonicalUrl: nullableUrl,
    isBreaking: zod_1.z.boolean().optional(),
    isFeatured: zod_1.z.boolean().optional(),
    status: zod_1.z.nativeEnum(client_1.ArticleStatus).optional(),
});
const updateArticleSchema = createArticleSchema
    .omit({ status: true })
    .partial()
    .strict();
// GET /api/articles/breaking
router.get("/breaking", async (_req, res) => {
    const limit = Math.min(Number(_req.query.limit) || 5, 20);
    const articles = await prisma_1.prisma.article.findMany({
        where: { status: client_1.ArticleStatus.PUBLISHED, isBreaking: true },
        orderBy: [{ publishedAt: "desc" }],
        take: limit,
        include: article_service_1.articleInclude,
    });
    (0, http_1.sendSuccess)(res, articles.map(article_service_1.mapArticleListItem));
});
// GET /api/articles/trending
router.get("/trending", async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 6, 20);
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const articles = await prisma_1.prisma.article.findMany({
        where: { status: client_1.ArticleStatus.PUBLISHED, publishedAt: { gte: since } },
        orderBy: [{ views: { _count: "desc" } }, { viewCount: "desc" }, { publishedAt: "desc" }],
        take: limit,
        include: article_service_1.articleInclude,
    });
    (0, http_1.sendSuccess)(res, articles.map(article_service_1.mapArticleListItem));
});
// GET /api/articles/most-read
router.get("/most-read", async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 5, 20);
    const articles = await prisma_1.prisma.article.findMany({
        where: { status: client_1.ArticleStatus.PUBLISHED },
        orderBy: [{ viewCount: "desc" }, { publishedAt: "desc" }],
        take: limit,
        include: article_service_1.articleInclude,
    });
    (0, http_1.sendSuccess)(res, articles.map(article_service_1.mapArticleListItem));
});
// GET /api/articles — public list, or admin listing for staff (scope=admin / status / mine)
router.get("/", auth_1.optionalAuth, async (req, res) => {
    const { page, limit, skip, take } = (0, http_1.getPagination)(req.query, {
        page: 1,
        limit: 12,
    });
    const q = req.query;
    const where = (0, article_service_1.buildArticleWhere)({
        category: q.category?.trim() || undefined,
        tag: q.tag?.trim() || undefined,
        author: q.author?.trim() || undefined,
        q: q.q?.trim() || undefined,
        status: q.status && q.status !== "ALL" ? q.status : undefined,
        mine: q.mine === "true" || q.mine === "1",
        scope: q.scope,
        featured: q.featured === "true" || q.featured === "1",
    }, req.user);
    const orderBy = (0, article_service_1.articleOrderBy)(q.sort);
    const [total, articles] = await Promise.all([
        prisma_1.prisma.article.count({ where }),
        prisma_1.prisma.article.findMany({ where, orderBy, skip, take, include: article_service_1.articleInclude }),
    ]);
    (0, http_1.sendSuccess)(res, articles.map(article_service_1.mapArticleListItem), (0, http_1.paginationMeta)(total, page, limit));
});
// GET /api/articles/id/:id — authenticated preview/edit (staff or article owner)
router.get("/id/:id", auth_1.authenticate, async (req, res) => {
    const article = await prisma_1.prisma.article.findUnique({
        where: { id: String(req.params.id) },
        include: article_service_1.articleInclude,
    });
    if (!article)
        throw (0, errors_1.notFound)("Article");
    const user = req.user;
    const staff = auth_1.STAFF_ROLES.includes(user.role);
    if (!staff && article.authorId !== user.id)
        throw (0, errors_1.forbidden)("You cannot access this article");
    (0, http_1.sendSuccess)(res, (0, article_service_1.mapArticle)(article));
});
// GET /api/articles/:slug — public article detail (also resolves slug history)
router.get("/:slug", auth_1.optionalAuth, async (req, res) => {
    const found = await (0, article_service_1.getPublishedArticleBySlugOrId)(String(req.params.slug));
    if (!found)
        throw (0, errors_1.notFound)("Article");
    const { article, canonicalSlug, redirected } = found;
    const track = req.query.track !== "0";
    if (track) {
        // Register view
        const ip = req.ip || req.socket.remoteAddress || "";
        const ipHash = ip ? (0, node_crypto_1.createHash)("sha256").update(ip).digest("hex").slice(0, 32) : null;
        void prisma_1.prisma
            .$transaction([
            prisma_1.prisma.article.update({ where: { id: article.id }, data: { viewCount: { increment: 1 } } }),
            prisma_1.prisma.articleView.create({ data: { articleId: article.id, userId: req.user?.id ?? null, ipHash } }),
        ])
            .catch((error) => console.error("[article] failed to record view", error));
    }
    const [related, prevArticle, nextArticle] = await Promise.all([
        prisma_1.prisma.article.findMany({
            where: {
                status: client_1.ArticleStatus.PUBLISHED,
                categoryId: article.categoryId,
                id: { not: article.id },
            },
            orderBy: [{ publishedAt: "desc" }],
            take: 3,
            include: article_service_1.articleInclude,
        }),
        prisma_1.prisma.article.findFirst({
            where: {
                status: client_1.ArticleStatus.PUBLISHED,
                id: { not: article.id },
                publishedAt: { lt: article.publishedAt ?? article.createdAt },
            },
            orderBy: { publishedAt: "desc" },
            select: { slug: true, title: true },
        }),
        prisma_1.prisma.article.findFirst({
            where: {
                status: client_1.ArticleStatus.PUBLISHED,
                id: { not: article.id },
                publishedAt: { gt: article.publishedAt ?? article.createdAt },
            },
            orderBy: { publishedAt: "asc" },
            select: { slug: true, title: true },
        }),
    ]);
    const mapped = (0, article_service_1.mapArticle)(article);
    (0, http_1.sendSuccess)(res, {
        ...mapped,
        viewCount: mapped.viewCount + (track ? 1 : 0),
        canonicalSlug,
        redirected,
        related: related.map(article_service_1.mapArticleListItem),
        prevArticle,
        nextArticle,
    });
});
// POST /api/articles
router.post("/", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.AUTHOR_ROLES), (0, validate_1.validateBody)(createArticleSchema), async (req, res) => {
    const article = await (0, article_service_1.createArticle)(req.user, req.body);
    await (0, audit_1.writeAudit)({
        req,
        action: "ARTICLE_CREATE",
        entityType: "Article",
        entityId: article.id,
        newData: { title: article.title, slug: article.slug, status: article.status },
    });
    (0, http_1.sendSuccess)(res, (0, article_service_1.mapArticle)(article), undefined, 201);
});
// PATCH /api/articles/:id
router.patch("/:id", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.AUTHOR_ROLES), (0, validate_1.validateBody)(updateArticleSchema), async (req, res) => {
    const before = await prisma_1.prisma.article.findUnique({
        where: { id: String(req.params.id) },
        select: { title: true, slug: true, status: true, categoryId: true, excerpt: true },
    });
    if (!before)
        throw (0, errors_1.notFound)("Article");
    const article = await (0, article_service_1.updateArticle)(req.user, String(req.params.id), req.body);
    await (0, audit_1.writeAudit)({
        req,
        action: "ARTICLE_UPDATE",
        entityType: "Article",
        entityId: article.id,
        oldData: before,
        newData: { title: article.title, slug: article.slug, status: article.status, categoryId: article.categoryId },
    });
    (0, http_1.sendSuccess)(res, (0, article_service_1.mapArticle)(article));
});
// PATCH /api/articles/:id/status
router.patch("/:id/status", auth_1.authenticate, (0, validate_1.validateBody)(zod_1.z.object({
    status: zod_1.z.nativeEnum(client_1.ArticleStatus),
    note: zod_1.z.string().trim().max(500).optional(),
})), async (req, res) => {
    const { status, note } = req.body;
    const before = await prisma_1.prisma.article.findUnique({
        where: { id: String(req.params.id) },
        select: { status: true, title: true },
    });
    if (!before)
        throw (0, errors_1.notFound)("Article");
    const article = await (0, article_service_1.transitionArticleStatus)(req.user, String(req.params.id), status, note);
    await (0, audit_1.writeAudit)({
        req,
        action: "ARTICLE_STATUS_CHANGE",
        entityType: "Article",
        entityId: article.id,
        oldData: { status: before.status },
        newData: { status: article.status, note: note ?? null },
    });
    (0, http_1.sendSuccess)(res, (0, article_service_1.mapArticle)(article));
});
// DELETE /api/articles/:id
router.delete("/:id", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.AUTHOR_ROLES), async (req, res) => {
    const article = await prisma_1.prisma.article.findUnique({
        where: { id: String(req.params.id) },
        select: { id: true, title: true, slug: true, status: true, authorId: true },
    });
    if (!article)
        throw (0, errors_1.notFound)("Article");
    const user = req.user;
    const isAdmin = user.role === client_1.Role.ADMIN || user.role === client_1.Role.SUPER_ADMIN;
    const ownerDeletable = user.id === article.authorId && [client_1.ArticleStatus.DRAFT, client_1.ArticleStatus.REJECTED].includes(article.status);
    if (article.status === client_1.ArticleStatus.PUBLISHED) {
        if (!isAdmin)
            throw (0, errors_1.forbidden)("Published articles can only be deleted by an administrator");
    }
    else if (!isAdmin && !ownerDeletable) {
        throw (0, errors_1.forbidden)("You cannot delete this article");
    }
    await prisma_1.prisma.article.delete({ where: { id: article.id } });
    await (0, audit_1.writeAudit)({
        req,
        action: "ARTICLE_DELETE",
        entityType: "Article",
        entityId: article.id,
        oldData: article,
    });
    (0, http_1.sendSuccess)(res, { message: "Article deleted", id: article.id });
});
exports.default = router;
//# sourceMappingURL=article.routes.js.map