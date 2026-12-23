import { Router } from "express";
import { ArticleStatus, Role } from "@prisma/client";
import { prisma } from "../../database/prisma";
import { ADMIN_ROLES, authenticate, requireRole, STAFF_ROLES } from "../../middlewares/auth";
import { sendSuccess } from "../../utils/http";

const router = Router();

function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

// GET /api/analytics/overview — staff dashboard
router.get("/overview", authenticate, requireRole(...STAFF_ROLES, Role.MODERATOR), async (req, res) => {
  const now = new Date();
  const today = startOfDay(now);
  const weekAgo = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000);
  const monthAgo = new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000);

  const [
    articleStatusGroups,
    totalUsers,
    totalMedia,
    pendingComments,
    newsletterCount,
    totalViewSum,
    viewsToday,
    viewsWeek,
    viewsMonth,
    topArticles,
    categoryGroups,
    authorGroups,
  ] = await Promise.all([
    prisma.article.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.user.count(),
    prisma.media.count(),
    prisma.comment.count({ where: { status: "PENDING" } }),
    prisma.newsletterSubscriber.count({ where: { isActive: true } }),
    prisma.article.aggregate({ _sum: { viewCount: true } }),
    prisma.articleView.count({ where: { createdAt: { gte: today } } }),
    prisma.articleView.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.articleView.count({ where: { createdAt: { gte: monthAgo } } }),
    prisma.article.findMany({
      where: { status: ArticleStatus.PUBLISHED },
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
    prisma.article.groupBy({
      by: ["categoryId"],
      where: { status: ArticleStatus.PUBLISHED },
      _count: { _all: true },
      _sum: { viewCount: true },
    }),
    prisma.article.groupBy({
      by: ["authorId"],
      where: { status: ArticleStatus.PUBLISHED },
      _count: { _all: true },
      _sum: { viewCount: true },
    }),
  ]);

  const [categories, authors] = await Promise.all([
    prisma.category.findMany({
      where: { id: { in: categoryGroups.map((g) => g.categoryId) } },
      select: { id: true, name: true, slug: true },
    }),
    prisma.user.findMany({
      where: { id: { in: authorGroups.map((g) => g.authorId) } },
      select: { id: true, name: true, username: true },
    }),
  ]);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const authorMap = new Map(authors.map((a) => [a.id, a]));

  const statusCounts: Record<string, number> = {};
  for (const group of articleStatusGroups) statusCounts[group.status] = group._count._all;

  const isAdmin = Boolean(req.user && ADMIN_ROLES.includes(req.user.role));
  const recentAudit = isAdmin
    ? await prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { user: { select: { name: true, username: true } } },
      })
    : [];

  sendSuccess(res, {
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

export default router;
