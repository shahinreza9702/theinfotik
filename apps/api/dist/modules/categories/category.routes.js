"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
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
const client_1 = require("@prisma/client");
const router = (0, express_1.Router)();
const categoryInclude = {
    parent: { select: { id: true, name: true, slug: true } },
    image: { select: { id: true, url: true, altText: true } },
    _count: { select: { articles: true, children: true } },
};
function mapCategory(category, publishedCount) {
    return {
        ...category,
        articleCount: publishedCount ?? category._count.articles,
        imageUrl: category.image?.url ?? null,
    };
}
const nullableId = zod_1.z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? null : value), zod_1.z.string().min(1).nullable().optional());
const categoryFields = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(80),
    slug: zod_1.z.string().trim().max(120).optional(),
    description: zod_1.z.string().trim().max(1000).nullable().optional(),
    parentId: nullableId,
    imageId: nullableId,
    isActive: zod_1.z.boolean().optional(),
    sortOrder: zod_1.z.coerce.number().int().min(0).max(9999).optional(),
});
const createCategorySchema = categoryFields;
const updateCategorySchema = categoryFields.partial().strict();
// GET /api/categories
router.get("/", auth_1.optionalAuth, async (req, res) => {
    const staff = Boolean(req.user && auth_1.ADMIN_ROLES.includes(req.user.role));
    const showAll = staff && (req.query.all === "1" || req.query.all === "true" || req.query.scope === "admin");
    const categories = await prisma_1.prisma.category.findMany({
        where: showAll ? {} : { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        include: categoryInclude,
    });
    const publishedCounts = await prisma_1.prisma.article.groupBy({
        by: ["categoryId"],
        where: { status: client_1.ArticleStatus.PUBLISHED },
        _count: { _all: true },
    });
    const countMap = new Map(publishedCounts.map((row) => [row.categoryId, row._count._all]));
    (0, http_1.sendSuccess)(res, categories.map((category) => mapCategory(category, showAll ? category._count.articles : countMap.get(category.id) ?? 0)));
});
// GET /api/categories/:slug — category landing page with paginated published articles
router.get("/:slug", async (req, res) => {
    const category = await prisma_1.prisma.category.findUnique({
        where: { slug: String(req.params.slug) },
        include: categoryInclude,
    });
    if (!category || !category.isActive)
        throw (0, errors_1.notFound)("Category");
    const { page, limit, skip, take } = (0, http_1.getPagination)(req.query, {
        page: 1,
        limit: 12,
    });
    const sort = typeof req.query.sort === "string" ? req.query.sort : "latest";
    const where = { status: client_1.ArticleStatus.PUBLISHED, categoryId: category.id };
    const [total, articles] = await Promise.all([
        prisma_1.prisma.article.count({ where }),
        prisma_1.prisma.article.findMany({ where, orderBy: (0, article_service_1.articleOrderBy)(sort), skip, take, include: article_service_1.articleInclude }),
    ]);
    (0, http_1.sendSuccess)(res, {
        category: mapCategory(category, total),
        articles: articles.map(article_service_1.mapArticleListItem),
    }, (0, http_1.paginationMeta)(total, page, limit));
});
// POST /api/categories
router.post("/", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES), (0, validate_1.validateBody)(createCategorySchema), async (req, res) => {
    const input = req.body;
    const name = (0, sanitize_1.plainText)(input.name);
    if (input.parentId) {
        const parent = await prisma_1.prisma.category.findUnique({ where: { id: input.parentId }, select: { id: true } });
        if (!parent)
            throw new errors_1.AppError(422, "Parent category does not exist", "VALIDATION_ERROR");
    }
    if (input.imageId) {
        const image = await prisma_1.prisma.media.findUnique({ where: { id: input.imageId }, select: { id: true } });
        if (!image)
            throw new errors_1.AppError(422, "Selected image does not exist", "VALIDATION_ERROR");
    }
    let slug;
    if (input.slug) {
        slug = (0, slug_1.slugify)(input.slug);
        if (!(0, slug_1.isValidSlug)(slug) || (0, slug_1.isReservedSlug)(slug)) {
            throw new errors_1.AppError(422, "This slug is invalid or reserved", "VALIDATION_ERROR");
        }
        await (0, slug_1.assertCategorySlugAvailable)(prisma_1.prisma, slug).catch((error) => {
            throw (0, errors_1.conflict)(error.message);
        });
    }
    else {
        slug = await (0, slug_1.generateUniqueCategorySlug)(prisma_1.prisma, name);
    }
    const category = await prisma_1.prisma.category.create({
        data: {
            name,
            slug,
            description: input.description ? (0, sanitize_1.plainText)(input.description) : null,
            parentId: input.parentId || null,
            imageId: input.imageId || null,
            isActive: input.isActive ?? true,
            sortOrder: input.sortOrder ?? 0,
        },
        include: categoryInclude,
    });
    await (0, audit_1.writeAudit)({
        req,
        action: "CATEGORY_CREATE",
        entityType: "Category",
        entityId: category.id,
        newData: category,
    });
    (0, http_1.sendSuccess)(res, mapCategory(category), undefined, 201);
});
// PATCH /api/categories/:id
router.patch("/:id", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES), (0, validate_1.validateBody)(updateCategorySchema), async (req, res) => {
    const existing = await prisma_1.prisma.category.findUnique({ where: { id: String(req.params.id) } });
    if (!existing)
        throw (0, errors_1.notFound)("Category");
    const input = req.body;
    if (input.parentId) {
        if (input.parentId === existing.id) {
            throw new errors_1.AppError(422, "A category cannot be its own parent", "VALIDATION_ERROR");
        }
        let cursor = input.parentId;
        let safety = 0;
        while (cursor && safety < 50) {
            const parent = await prisma_1.prisma.category.findUnique({
                where: { id: cursor },
                select: { id: true, parentId: true },
            });
            if (!parent)
                throw new errors_1.AppError(422, "Parent category does not exist", "VALIDATION_ERROR");
            if (parent.id === existing.id) {
                throw new errors_1.AppError(422, "Parent selection would create a cycle", "VALIDATION_ERROR");
            }
            cursor = parent.parentId;
            safety += 1;
        }
    }
    if (input.imageId) {
        const image = await prisma_1.prisma.media.findUnique({ where: { id: input.imageId }, select: { id: true } });
        if (!image)
            throw new errors_1.AppError(422, "Selected image does not exist", "VALIDATION_ERROR");
    }
    const data = {};
    if (input.name !== undefined)
        data.name = (0, sanitize_1.plainText)(input.name);
    if (input.description !== undefined)
        data.description = input.description ? (0, sanitize_1.plainText)(input.description) : null;
    if (input.isActive !== undefined)
        data.isActive = input.isActive;
    if (input.sortOrder !== undefined)
        data.sortOrder = input.sortOrder;
    if (input.parentId !== undefined) {
        data.parent = input.parentId ? { connect: { id: input.parentId } } : { disconnect: true };
    }
    if (input.imageId !== undefined) {
        data.image = input.imageId ? { connect: { id: input.imageId } } : { disconnect: true };
    }
    if (input.slug !== undefined) {
        const nextSlug = (0, slug_1.slugify)(input.slug);
        if (nextSlug !== existing.slug) {
            if (!(0, slug_1.isValidSlug)(nextSlug) || (0, slug_1.isReservedSlug)(nextSlug)) {
                throw new errors_1.AppError(422, "This slug is invalid or reserved", "VALIDATION_ERROR");
            }
            await (0, slug_1.assertCategorySlugAvailable)(prisma_1.prisma, nextSlug, existing.id).catch((error) => {
                throw (0, errors_1.conflict)(error.message);
            });
            data.slug = nextSlug;
        }
    }
    const category = await prisma_1.prisma.category.update({
        where: { id: existing.id },
        data,
        include: categoryInclude,
    });
    await (0, audit_1.writeAudit)({
        req,
        action: "CATEGORY_UPDATE",
        entityType: "Category",
        entityId: category.id,
        oldData: existing,
        newData: category,
    });
    (0, http_1.sendSuccess)(res, mapCategory(category));
});
// DELETE /api/categories/:id
router.delete("/:id", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES), async (req, res) => {
    const existing = await prisma_1.prisma.category.findUnique({
        where: { id: String(req.params.id) },
        include: { _count: { select: { articles: true, children: true } } },
    });
    if (!existing)
        throw (0, errors_1.notFound)("Category");
    if (existing._count.articles > 0) {
        throw (0, errors_1.conflict)("Cannot delete a category that still has articles. Reassign them first.");
    }
    if (existing._count.children > 0) {
        throw (0, errors_1.conflict)("Cannot delete a category that has subcategories.");
    }
    await prisma_1.prisma.category.delete({ where: { id: existing.id } });
    await (0, audit_1.writeAudit)({
        req,
        action: "CATEGORY_DELETE",
        entityType: "Category",
        entityId: existing.id,
        oldData: { name: existing.name, slug: existing.slug },
    });
    (0, http_1.sendSuccess)(res, { message: "Category deleted", id: existing.id });
});
exports.default = router;
//# sourceMappingURL=category.routes.js.map