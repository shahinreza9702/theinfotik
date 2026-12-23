"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const http_1 = require("../../utils/http");
const router = (0, express_1.Router)();
function startOfDay(date = new Date()) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
}
// GET /api/analytics/overview — staff dashboard
router.get("/overview", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.STAFF_ROLES, client_1.Role.MODERATOR), async (req, res) => {
    const now = new Date();
    const today = startOfDay(now);
    const weekAgo = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000);
    const [articleStatusGroups, totalUsers, totalMedia, pendingComments, newsletterCount, totalViewSum, viewsToday, viewsWeek, viewsMonth, topArticles, categoryGroups, authorGroups,] = await Promise.all([
        prisma_1.prisma.article.groupBy({ by: ["status"], _count: { _all: true } }),
        prisma_1.prisma.user.count(),
        prisma_1.prisma.media.count(),
        prisma_1.prisma.comment.count({ where: { status: "PENDING" } }),
        prisma_1.prisma.newsletterSubscriber.count({ where: { isActive: true } }),
        prisma_1.prisma.article.aggregate({ _sum: { viewCount: true } }),
        prisma_1.prisma.articleView.count({ where: { createdAt: { gte: today } } }),
        prisma_1.prisma.articleView.count({ where: { createdAt: { gte: weekAgo } } }),
        prisma_1.prisma.articleView.count({ where: { createdAt: { gte: monthAgo } } }),
        prisma_1.prisma.article.findMany({
            where: { status: client_1.ArticleStatus.PUBLISHED },
            orderBy: { viewCount: "desc" },
            take: 5,
            select: {
                id: true,
                title: true,
                slug: true,
                viewCount: true,
                publishedAt: true,
                category: { select: { name: true, slug: true } },
                author: { select: { name: true, username: true } },
            },
        }),
        prisma_1.prisma.article.groupBy({
            by: ["categoryId"],
            where: { status: client_1.ArticleStatus.PUBLISHED },
            _count: { _all: true },
            _sum: { viewCount: true },
        }),
        prisma_1.prisma.article.groupBy({
            by: ["authorId"],
            where: { status: client_1.ArticleStatus.PUBLISHED },
            _count: { _all: true },
            _sum: { viewCount: true },
        }),
    ]);
    const [categories, authors] = await Promise.all([
        prisma_1.prisma.category.findMany({
            where: { id: { in: categoryGroups.map((g) => g.categoryId) } },
            select: { id: true, name: true, slug: true },
        }),
        prisma_1.prisma.user.findMany({
            where: { id: { in: authorGroups.map((g) => g.authorId) } },
            select: { id: true, name: true, username: true },
        }),
    ]);
    const categoryMap = new Map(categories.map((c) => [c.id, c]));
    const authorMap = new Map(authors.map((a) => [a.id, a]));
    const statusCounts = {};
    for (const group of articleStatusGroups)
        statusCounts[group.status] = group._count._all;
    const isAdmin = Boolean(req.user && auth_1.ADMIN_ROLES.includes(req.user.role));
    const recentAudit = isAdmin
        ? await prisma_1.prisma.auditLog.findMany({
            orderBy: { createdAt: "desc" },
            take: 5,
            include: { user: { select: { name: true, username: true } } },
        })
        : [];
    (0, http_1.sendSuccess)(res, {
        totals: {
            articles: articleStatusGroups.reduce((sum, g) => sum + g._count._all, 0),
            publishedArticles: statusCounts.PUBLISHED ?? 0,
            users: totalUsers,
            media: totalMedia,
            pendingComments,
            newsletterSubscribers: newsletterCount,
            totalViews: totalViewSum._sum.viewCount ?? 0,
        },
        articleStatusCounts: statusCounts,
        views: { today: viewsToday, last7Days: viewsWeek, last30Days: viewsMonth },
        topArticles,
        topCategories: categoryGroups
            .map((g) => ({
            ...(categoryMap.get(g.categoryId) ?? { id: g.categoryId, name: "Unknown", slug: "" }),
            articleCount: g._count._all,
            views: g._sum.viewCount ?? 0,
        }))
            .sort((a, b) => b.views - a.views)
            .slice(0, 5),
        topAuthors: authorGroups
            .map((g) => ({
            ...(authorMap.get(g.authorId) ?? { id: g.authorId, name: "Unknown", username: "" }),
            articleCount: g._count._all,
            views: g._sum.viewCount ?? 0,
        }))
            .sort((a, b) => b.views - a.views)
            .slice(0, 5),
        recentAudit,
    });
});
exports.default = router;
//# sourceMappingURL=analytics.routes.js.map