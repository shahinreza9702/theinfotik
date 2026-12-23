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
const sanitize_1 = require("../../utils/sanitize");
const slug_1 = require("../../utils/slug");
const article_service_1 = require("../articles/article.service");
const router = (0, express_1.Router)();
const tagInclude = { _count: { select: { articles: true } } };
function mapTag(tag) {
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
const createTagSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(1).max(60),
    slug: zod_1.z.string().trim().max(80).optional(),
    description: zod_1.z.string().trim().max(500).nullable().optional(),
});
const updateTagSchema = zod_1.z
    .object({
    name: zod_1.z.string().trim().min(1).max(60).optional(),
    slug: zod_1.z.string().trim().max(80).optional(),
    description: zod_1.z.string().trim().max(500).nullable().optional(),
})
    .strict();
// GET /api/tags/suggestions?q=term — case-insensitive tag autocomplete
router.get("/suggestions", async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 20);
    if (!q) {
        const popular = await prisma_1.prisma.tag.findMany({
            orderBy: { articles: { _count: "desc" } },
            take: limit,
            include: tagInclude,
        });
        (0, http_1.sendSuccess)(res, popular.map(mapTag));
        return;
    }
    const tags = await prisma_1.prisma.tag.findMany({
        where: { name: { contains: q, mode: "insensitive" } },
        include: tagInclude,
        take: 50,
        orderBy: { name: "asc" },
    });
    const lower = q.toLowerCase();
    const sorted = tags.sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(lower) ? 0 : 1;
        const bStarts = b.name.toLowerCase().startsWith(lower) ? 0 : 1;
        if (aStarts !== bStarts)
            return aStarts - bStarts;
        const aExact = a.name.toLowerCase() === lower ? 0 : 1;
        const bExact = b.name.toLowerCase() === lower ? 0 : 1;
        if (aExact !== bExact)
            return aExact - bExact;
        return a.name.localeCompare(b.name);
    });
    (0, http_1.sendSuccess)(res, sorted.slice(0, limit).map(mapTag));
});
// GET /api/tags — list/autocomplete for admin
router.get("/", auth_1.optionalAuth, async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 200);
    const tags = await prisma_1.prisma.tag.findMany({
        where: q ? { name: { contains: q, mode: "insensitive" } } : undefined,
        orderBy: { name: "asc" },
        take: limit,
        include: tagInclude,
    });
    (0, http_1.sendSuccess)(res, tags.map(mapTag));
});
// GET /api/tags/:slug — tag landing page with paginated published articles
router.get("/:slug", async (req, res) => {
    const tag = await prisma_1.prisma.tag.findUnique({ where: { slug: String(req.params.slug) }, include: tagInclude });
    if (!tag)
        throw (0, errors_1.notFound)("Tag");
    const { page, limit, skip, take } = (0, http_1.getPagination)(req.query, {
        page: 1,
        limit: 12,
    });
    const sort = typeof req.query.sort === "string" ? req.query.sort : "latest";
    const where = {
        status: client_1.ArticleStatus.PUBLISHED,
        tags: { some: { tagId: tag.id } },
    };
    const [total, articles] = await Promise.all([
        prisma_1.prisma.article.count({ where }),
        prisma_1.prisma.article.findMany({ where, orderBy: (0, article_service_1.articleOrderBy)(sort), skip, take, include: article_service_1.articleInclude }),
    ]);
    (0, http_1.sendSuccess)(res, {
        tag: { ...mapTag(tag), articleCount: total },
        articles: articles.map(article_service_1.mapArticleListItem),
    }, (0, http_1.paginationMeta)(total, page, limit));
});
// POST /api/tags — upsert (existing tag with same normalized slug/name is returned)
router.post("/", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.AUTHOR_ROLES), (0, validate_1.validateBody)(createTagSchema), async (req, res) => {
    const input = req.body;
    const name = (0, sanitize_1.plainText)(input.name);
    const baseSlug = (0, slug_1.slugify)(input.slug || name) || "tag";
    const existing = await prisma_1.prisma.tag.findFirst({
        where: {
            OR: [{ slug: baseSlug }, { name: { equals: name, mode: "insensitive" } }],
        },
        include: tagInclude,
    });
    if (existing) {
        (0, http_1.sendSuccess)(res, mapTag(existing), { created: false });
        return;
    }
    let slug = baseSlug;
    if (input.slug) {
        if (!(0, slug_1.isValidSlug)(slug))
            throw new errors_1.AppError(422, "Invalid tag slug", "VALIDATION_ERROR");
        const taken = await prisma_1.prisma.tag.findUnique({ where: { slug }, select: { id: true } });
        if (taken)
            throw (0, errors_1.conflict)("This tag slug is already in use");
    }
    else {
        slug = await (0, slug_1.generateUniqueTagSlug)(prisma_1.prisma, baseSlug);
    }
    const tag = await prisma_1.prisma.tag.create({
        data: { name, slug, description: input.description ? (0, sanitize_1.plainText)(input.description) : null },
        include: tagInclude,
    });
    await (0, audit_1.writeAudit)({
        req,
        action: "TAG_CREATE",
        entityType: "Tag",
        entityId: tag.id,
        newData: tag,
    });
    (0, http_1.sendSuccess)(res, mapTag(tag), { created: true }, 201);
});
// PATCH /api/tags/:id
router.patch("/:id", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.STAFF_ROLES), (0, validate_1.validateBody)(updateTagSchema), async (req, res) => {
    const existing = await prisma_1.prisma.tag.findUnique({ where: { id: String(req.params.id) } });
    if (!existing)
        throw (0, errors_1.notFound)("Tag");
    const input = req.body;
    const data = {};
    if (input.name !== undefined) {
        const name = (0, sanitize_1.plainText)(input.name);
        const duplicate = await prisma_1.prisma.tag.findFirst({
            where: { name: { equals: name, mode: "insensitive" }, id: { not: existing.id } },
            select: { id: true },
        });
        if (duplicate)
            throw (0, errors_1.conflict)("A tag with this name already exists");
        data.name = name;
        if (input.slug === undefined) {
            data.slug = await (0, slug_1.generateUniqueTagSlug)(prisma_1.prisma, name, existing.id);
        }
    }
    if (input.slug !== undefined) {
        const nextSlug = (0, slug_1.slugify)(input.slug);
        if (!(0, slug_1.isValidSlug)(nextSlug))
            throw new errors_1.AppError(422, "Invalid tag slug", "VALIDATION_ERROR");
        if (nextSlug !== existing.slug) {
            const taken = await prisma_1.prisma.tag.findUnique({ where: { slug: nextSlug }, select: { id: true } });
            if (taken && taken.id !== existing.id)
                throw (0, errors_1.conflict)("This tag slug is already in use");
            data.slug = nextSlug;
        }
    }
    if (input.description !== undefined) {
        data.description = input.description ? (0, sanitize_1.plainText)(input.description) : null;
    }
    const tag = await prisma_1.prisma.tag.update({ where: { id: existing.id }, data, include: tagInclude });
    await (0, audit_1.writeAudit)({
        req,
        action: "TAG_UPDATE",
        entityType: "Tag",
        entityId: tag.id,
        oldData: existing,
        newData: tag,
    });
    (0, http_1.sendSuccess)(res, mapTag(tag));
});
// DELETE /api/tags/:id
router.delete("/:id", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES, client_1.Role.EDITOR), async (req, res) => {
    const existing = await prisma_1.prisma.tag.findUnique({ where: { id: String(req.params.id) } });
    if (!existing)
        throw (0, errors_1.notFound)("Tag");
    await prisma_1.prisma.tag.delete({ where: { id: existing.id } });
    await (0, audit_1.writeAudit)({
        req,
        action: "TAG_DELETE",
        entityType: "Tag",
        entityId: existing.id,
        oldData: existing,
    });
    (0, http_1.sendSuccess)(res, { message: "Tag deleted", id: existing.id });
});
exports.default = router;
//# sourceMappingURL=tag.routes.js.map