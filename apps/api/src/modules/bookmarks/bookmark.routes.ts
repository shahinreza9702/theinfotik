import { Router } from "express";
import { ArticleStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import { authenticate } from "../../middlewares/auth";
import { validateBody } from "../../middlewares/validate";
import { notFound } from "../../utils/errors";
import { sendSuccess } from "../../utils/http";
import { articleInclude } from "../articles/article.service";

const router = Router();

const bookmarkInclude = {
  article: { include: articleInclude },
} as const;

// GET /api/bookmarks — own bookmarks
router.get("/", authenticate, async (req, res) => {
  const bookmarks = await prisma.bookmark.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" },
    include: bookmarkInclude,
  });
  sendSuccess(
    res,
    bookmarks
      .filter((bookmark) => bookmark.article.status === ArticleStatus.PUBLISHED)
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
      }))
  );
});

// POST /api/bookmarks
router.post("/", authenticate, validateBody(z.object({ articleId: z.string().min(1) })), async (req, res) => {
  const { articleId } = req.body as { articleId: string };
  const article = await prisma.article.findUnique({ where: { id: articleId }, select: { id: true, status: true } });
  if (!article || article.status !== ArticleStatus.PUBLISHED) throw notFound("Article");

  const bookmark = await prisma.bookmark.upsert({
    where: { userId_articleId: { userId: req.user!.id, articleId } },
    create: { userId: req.user!.id, articleId },
    update: {},
    include: { article: { select: { id: true, title: true, slug: true } } },
  });
  sendSuccess(res, bookmark, undefined, 201);
});

// DELETE /api/bookmarks/:articleId
router.delete("/:articleId", authenticate, async (req, res) => {
  await prisma.bookmark.deleteMany({
    where: { userId: req.user!.id, articleId: String(req.params.articleId) },
  });
  sendSuccess(res, { message: "Bookmark removed", articleId: String(req.params.articleId) });
});

export default router;
