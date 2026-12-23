"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const prisma_1 = require("../../database/prisma");
const errors_1 = require("../../utils/errors");
const http_1 = require("../../utils/http");
const article_service_1 = require("../articles/article.service");
const router = (0, express_1.Router)();
// GET /api/authors/:username — public author profile + published articles
router.get("/:username", async (req, res) => {
    const author = await prisma_1.prisma.user.findFirst({
        where: {
            OR: [{ username: String(req.params.username) }, { id: String(req.params.username) }],
            isActive: true,
        },
        select: {
            id: true,
            name: true,
            username: true,
            avatarUrl: true,
            bio: true,
            role: true,
            createdAt: true,
        },
    });
    if (!author)
        throw (0, errors_1.notFound)("Author");
    const { page, limit, skip, take } = (0, http_1.getPagination)(req.query, {
        page: 1,
        limit: 12,
    });
    const where = { status: client_1.ArticleStatus.PUBLISHED, authorId: author.id };
    const sort = typeof req.query.sort === "string" ? req.query.sort : "latest";
    const [total, articles] = await Promise.all([
        prisma_1.prisma.article.count({ where }),
        prisma_1.prisma.article.findMany({ where, orderBy: (0, article_service_1.articleOrderBy)(sort), skip, take, include: article_service_1.articleInclude }),
    ]);
    (0, http_1.sendSuccess)(res, { author, articles: articles.map(article_service_1.mapArticleListItem) }, (0, http_1.paginationMeta)(total, page, limit));
});
exports.default = router;
//# sourceMappingURL=author.routes.js.map