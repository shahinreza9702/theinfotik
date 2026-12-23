import { Router } from "express";
import { ArticleStatus } from "@prisma/client";
import { prisma } from "../../database/prisma";
import { notFound } from "../../utils/errors";
import { getPagination, paginationMeta, sendSuccess } from "../../utils/http";
import { articleInclude, articleOrderBy, mapArticleListItem } from "../articles/article.service";

const router = Router();

// GET /api/authors/:username — public author profile + published articles
router.get("/:username", async (req, res) => {
  const author = await prisma.user.findFirst({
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
  if (!author) throw notFound("Author");

  const { page, limit, skip, take } = getPagination(req.query as Record<string, unknown>, {
    page: 1,
    limit: 12,
  });
  const where = { status: ArticleStatus.PUBLISHED, authorId: author.id };
  const sort = typeof req.query.sort === "string" ? req.query.sort : "latest";

  const [total, articles] = await Promise.all([
    prisma.article.count({ where }),
    prisma.article.findMany({ where, orderBy: articleOrderBy(sort), skip, take, include: articleInclude }),
  ]);

  sendSuccess(
    res,
    { author, articles: articles.map(mapArticleListItem) },
    paginationMeta(total, page, limit)
  );
});

export default router;
