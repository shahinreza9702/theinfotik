"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const validate_1 = require("../../middlewares/validate");
const errors_1 = require("../../utils/errors");
const http_1 = require("../../utils/http");
const article_service_1 = require("../articles/article.service");
const router = (0, express_1.Router)();
const bookmarkInclude = {
    article: { include: article_service_1.articleInclude },
};
// GET /api/bookmarks — own bookmarks
router.get("/", auth_1.authenticate, async (req, res) => {
    const bookmarks = await prisma_1.prisma.bookmark.findMany({
        where: { userId: req.user.id },
        orderBy: { createdAt: "desc" },
        include: bookmarkInclude,
    });
    (0, http_1.sendSuccess)(res, bookmarks
        .filter((bookmark) => bookmark.article.status === client_1.ArticleStatus.PUBLISHED)
        .map((bookmark) => ({
        id: bookmark.id,
        createdAt: bookmark.createdAt,
        article: {
            id: bookmark.article.id,
            title: bookmark.article.title,
            slug: bookmark.article.slug,
            excerpt: bookmark.article.excerpt,
            publishedAt: bookmark.article.publishedAt,
            readingTime: 1,
            coverImage: bookmark.article.coverImage,
            category: bookmark.article.category,
            author: bookmark.article.author,
        },
    })));
});
// POST /api/bookmarks
router.post("/", auth_1.authenticate, (0, validate_1.validateBody)(zod_1.z.object({ articleId: zod_1.z.string().min(1) })), async (req, res) => {
    const { articleId } = req.body;
    const article = await prisma_1.prisma.article.findUnique({ where: { id: articleId }, select: { id: true, status: true } });
    if (!article || article.status !== client_1.ArticleStatus.PUBLISHED)
        throw (0, errors_1.notFound)("Article");
    const bookmark = await prisma_1.prisma.bookmark.upsert({
        where: { userId_articleId: { userId: req.user.id, articleId } },
        create: { userId: req.user.id, articleId },
        update: {},
        include: { article: { select: { id: true, title: true, slug: true } } },
    });
    (0, http_1.sendSuccess)(res, bookmark, undefined, 201);
});
// DELETE /api/bookmarks/:articleId
router.delete("/:articleId", auth_1.authenticate, async (req, res) => {
    await prisma_1.prisma.bookmark.deleteMany({
        where: { userId: req.user.id, articleId: String(req.params.articleId) },
    });
    (0, http_1.sendSuccess)(res, { message: "Bookmark removed", articleId: String(req.params.articleId) });
});
exports.default = router;
//# sourceMappingURL=bookmark.routes.js.map