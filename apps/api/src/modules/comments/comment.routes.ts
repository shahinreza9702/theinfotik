import { Router } from "express";
import { ArticleStatus, CommentStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import { authenticate, MODERATION_ROLES, optionalAuth, requireRole } from "../../middlewares/auth";
import { commentLimiter } from "../../middlewares/rateLimit";
import { validateBody } from "../../middlewares/validate";
import { createNotification, writeAudit } from "../../utils/audit";
import { AppError, forbidden, notFound } from "../../utils/errors";
import { getPagination, paginationMeta, sendSuccess } from "../../utils/http";
import { plainText } from "../../utils/sanitize";

const router = Router();

const commentInclude = {
  user: { select: { id: true, name: true, username: true, avatarUrl: true, role: true } },
  moderator: { select: { id: true, name: true, username: true } },
  article: { select: { id: true, title: true, slug: true } },
  _count: { select: { replies: true } },
} satisfies Prisma.CommentInclude;

type CommentWithRelations = Prisma.CommentGetPayload<{ include: typeof commentInclude }>;

function mapComment(comment: CommentWithRelations) {
  return { ...comment, repliesCount: comment._count.replies, _count: undefined };
}

function isModerator(user?: { role: string }) {
  return Boolean(user && (MODERATION_ROLES as string[]).includes(user.role));
}

// GET /api/comments
router.get("/", optionalAuth, async (req, res) => {
  const { page, limit, skip, take } = getPagination(req.query as Record<string, unknown>, {
    page: 1,
    limit: 20,
  });
  const q = req.query as Record<string, string | undefined>;
  const mod = isModerator(req.user);

  const where: Prisma.CommentWhereInput = {};

  if (q.articleId) where.articleId = q.articleId;
  if (q.articleSlug) where.article = { slug: q.articleSlug };

  if (mod && (q.scope === "admin" || q.status)) {
    if (q.status && q.status !== "ALL") {
      if (!Object.values(CommentStatus).includes(q.status as CommentStatus)) {
        throw new AppError(422, "Invalid comment status", "VALIDATION_ERROR");
      }
      where.status = q.status as CommentStatus;
    }
    if (q.q && q.q.trim()) {
      const term = q.q.trim();
      where.OR = [
        { content: { contains: term, mode: "insensitive" } },
        { user: { name: { contains: term, mode: "insensitive" } } },
        { user: { username: { contains: term, mode: "insensitive" } } },
        { article: { title: { contains: term, mode: "insensitive" } } },
      ];
    }
  } else {
    where.status = CommentStatus.APPROVED;
    if (!q.articleId && !q.articleSlug) {
      throw new AppError(422, "articleId or articleSlug is required", "VALIDATION_ERROR");
    }
  }

  const includeCounts = mod && (q.scope === "admin" || Boolean(q.status));
  const [total, comments, pendingCount, approvedCount, rejectedCount] = await Promise.all([
    prisma.comment.count({ where }),
    prisma.comment.findMany({
      where,
      orderBy: { createdAt: q.sort === "oldest" ? "asc" : "desc" },
      skip,
      take,
      include: commentInclude,
    }),
    includeCounts ? prisma.comment.count({ where: { status: CommentStatus.PENDING } }) : Promise.resolve(0),
    includeCounts ? prisma.comment.count({ where: { status: CommentStatus.APPROVED } }) : Promise.resolve(0),
    includeCounts ? prisma.comment.count({ where: { status: CommentStatus.REJECTED } }) : Promise.resolve(0),
  ]);

  sendSuccess(
    res,
    comments.map(mapComment),
    includeCounts
      ? {
          ...paginationMeta(total, page, limit),
          counts: {
            ALL: pendingCount + approvedCount + rejectedCount,
            PENDING: pendingCount,
            APPROVED: approvedCount,
            REJECTED: rejectedCount,
          },
        }
      : paginationMeta(total, page, limit)
  );
});

// POST /api/comments — authenticated readers; comments require moderation
router.post(
  "/",
  authenticate,
  commentLimiter,
  validateBody(
    z.object({
      articleId: z.string().min(1),
      content: z.string().trim().min(2).max(2000),
      parentId: z.string().min(1).nullable().optional(),
    })
  ),
  async (req, res) => {
    const { articleId, content, parentId } = req.body as {
      articleId: string;
      content: string;
      parentId?: string | null;
    };
    const article = await prisma.article.findUnique({
      where: { id: articleId },
      select: { id: true, status: true, title: true, authorId: true },
    });
    if (!article || article.status !== ArticleStatus.PUBLISHED) throw notFound("Article");

    if (parentId) {
      const parent = await prisma.comment.findUnique({
        where: { id: parentId },
        select: { id: true, articleId: true },
      });
      if (!parent || parent.articleId !== article.id) {
        throw new AppError(422, "Parent comment is invalid for this article", "VALIDATION_ERROR");
      }
    }

    const comment = await prisma.comment.create({
      data: {
        articleId,
        userId: req.user!.id,
        parentId: parentId || null,
        content: plainText(content),
        status: CommentStatus.PENDING,
      },
      include: commentInclude,
    });

    if (article.authorId !== req.user!.id) {
      await createNotification(prisma, {
        userId: article.authorId,
        type: "COMMENT_PENDING",
        title: "New comment awaiting moderation",
        message: `${req.user!.name} commented on "${article.title}".`,
      });
    }

    sendSuccess(res, mapComment(comment), undefined, 201);
  }
);

// PATCH /api/comments/:id/status — moderation
router.patch(
  "/:id/status",
  authenticate,
  requireRole(...MODERATION_ROLES),
  validateBody(z.object({ status: z.nativeEnum(CommentStatus) })),
  async (req, res) => {
    const { status } = req.body as { status: CommentStatus };
    const existing = await prisma.comment.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) throw notFound("Comment");

    const comment = await prisma.comment.update({
      where: { id: existing.id },
      data: { status, moderatedBy: req.user!.id },
      include: commentInclude,
    });

    if (existing.userId !== req.user!.id && status !== CommentStatus.PENDING) {
      await createNotification(prisma, {
        userId: existing.userId,
        type: status === CommentStatus.APPROVED ? "COMMENT_APPROVED" : "COMMENT_REJECTED",
        title: status === CommentStatus.APPROVED ? "Comment approved" : "Comment rejected",
        message:
          status === CommentStatus.APPROVED
            ? "Your comment is now visible on the article."
            : "Your comment was rejected by a moderator.",
      });
    }

    await writeAudit({
      req,
      action: "COMMENT_STATUS_CHANGE",
      entityType: "Comment",
      entityId: comment.id,
      oldData: { status: existing.status },
      newData: { status: comment.status },
    });

    sendSuccess(res, mapComment(comment));
  }
);

// DELETE /api/comments/:id — owner or moderator
router.delete("/:id", authenticate, async (req, res) => {
  const existing = await prisma.comment.findUnique({
    where: { id: String(req.params.id) },
    select: { id: true, userId: true, articleId: true, content: true },
  });
  if (!existing) throw notFound("Comment");
  if (existing.userId !== req.user!.id && !isModerator(req.user)) {
    throw forbidden("You cannot delete this comment");
  }
  // Collect the full reply tree so no orphaned descendants remain.
  const idsToDelete = new Set<string>([existing.id]);
  let frontier = [existing.id];
  for (let depth = 0; depth < 20 && frontier.length > 0; depth += 1) {
    const children = await prisma.comment.findMany({
      where: { parentId: { in: frontier } },
      select: { id: true },
    });
    frontier = children.map((child) => child.id).filter((id) => !idsToDelete.has(id));
    for (const id of frontier) idsToDelete.add(id);
  }
  await prisma.$transaction(async (tx) => {
    await tx.comment.deleteMany({ where: { id: { in: Array.from(idsToDelete) } } });
  });
  await writeAudit({
    req,
    action: "COMMENT_DELETE",
    entityType: "Comment",
    entityId: existing.id,
    oldData: { articleId: existing.articleId, userId: existing.userId },
  });
  sendSuccess(res, { message: "Comment deleted", id: existing.id });
});

export default router;
