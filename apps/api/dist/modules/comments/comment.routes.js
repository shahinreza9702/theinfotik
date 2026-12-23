"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const rateLimit_1 = require("../../middlewares/rateLimit");
const validate_1 = require("../../middlewares/validate");
const audit_1 = require("../../utils/audit");
const errors_1 = require("../../utils/errors");
const http_1 = require("../../utils/http");
const sanitize_1 = require("../../utils/sanitize");
const router = (0, express_1.Router)();
const commentInclude = {
    user: { select: { id: true, name: true, username: true, avatarUrl: true, role: true } },
    moderator: { select: { id: true, name: true, username: true } },
    article: { select: { id: true, title: true, slug: true } },
    _count: { select: { replies: true } },
};
function mapComment(comment) {
    return { ...comment, repliesCount: comment._count.replies, _count: undefined };
}
function isModerator(user) {
    return Boolean(user && auth_1.MODERATION_ROLES.includes(user.role));
}
// GET /api/comments
router.get("/", auth_1.optionalAuth, async (req, res) => {
    const { page, limit, skip, take } = (0, http_1.getPagination)(req.query, {
        page: 1,
        limit: 20,
    });
    const q = req.query;
    const mod = isModerator(req.user);
    const where = {};
    if (q.articleId)
        where.articleId = q.articleId;
    if (q.articleSlug)
        where.article = { slug: q.articleSlug };
    if (mod && (q.scope === "admin" || q.status)) {
        if (q.status && q.status !== "ALL") {
            if (!Object.values(client_1.CommentStatus).includes(q.status)) {
                throw new errors_1.AppError(422, "Invalid comment status", "VALIDATION_ERROR");
            }
            where.status = q.status;
        }
    }
    else {
        where.status = client_1.CommentStatus.APPROVED;
        if (!q.articleId && !q.articleSlug) {
            throw new errors_1.AppError(422, "articleId or articleSlug is required", "VALIDATION_ERROR");
        }
    }
    const [total, comments] = await Promise.all([
        prisma_1.prisma.comment.count({ where }),
        prisma_1.prisma.comment.findMany({
            where,
            orderBy: { createdAt: q.sort === "oldest" ? "asc" : "desc" },
            skip,
            take,
            include: commentInclude,
        }),
    ]);
    (0, http_1.sendSuccess)(res, comments.map(mapComment), (0, http_1.paginationMeta)(total, page, limit));
});
// POST /api/comments — authenticated readers; comments require moderation
router.post("/", auth_1.authenticate, rateLimit_1.commentLimiter, (0, validate_1.validateBody)(zod_1.z.object({
    articleId: zod_1.z.string().min(1),
    content: zod_1.z.string().trim().min(2).max(2000),
    parentId: zod_1.z.string().min(1).nullable().optional(),
})), async (req, res) => {
    const { articleId, content, parentId } = req.body;
    const article = await prisma_1.prisma.article.findUnique({
        where: { id: articleId },
        select: { id: true, status: true, title: true, authorId: true },
    });
    if (!article || article.status !== client_1.ArticleStatus.PUBLISHED)
        throw (0, errors_1.notFound)("Article");
    if (parentId) {
        const parent = await prisma_1.prisma.comment.findUnique({
            where: { id: parentId },
            select: { id: true, articleId: true },
        });
        if (!parent || parent.articleId !== article.id) {
            throw new errors_1.AppError(422, "Parent comment is invalid for this article", "VALIDATION_ERROR");
        }
    }
    const comment = await prisma_1.prisma.comment.create({
        data: {
            articleId,
            userId: req.user.id,
            parentId: parentId || null,
            content: (0, sanitize_1.plainText)(content),
            status: client_1.CommentStatus.PENDING,
        },
        include: commentInclude,
    });
    if (article.authorId !== req.user.id) {
        await (0, audit_1.createNotification)(prisma_1.prisma, {
            userId: article.authorId,
            type: "COMMENT_PENDING",
            title: "New comment awaiting moderation",
            message: `${req.user.name} commented on "${article.title}".`,
        });
    }
    (0, http_1.sendSuccess)(res, mapComment(comment), undefined, 201);
});
// PATCH /api/comments/:id/status — moderation
router.patch("/:id/status", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.MODERATION_ROLES), (0, validate_1.validateBody)(zod_1.z.object({ status: zod_1.z.enum([client_1.CommentStatus.APPROVED, client_1.CommentStatus.REJECTED]) })), async (req, res) => {
    const { status } = req.body;
    const existing = await prisma_1.prisma.comment.findUnique({ where: { id: String(req.params.id) } });
    if (!existing)
        throw (0, errors_1.notFound)("Comment");
    const comment = await prisma_1.prisma.comment.update({
        where: { id: existing.id },
        data: { status, moderatedBy: req.user.id },
        include: commentInclude,
    });
    if (existing.userId !== req.user.id) {
        await (0, audit_1.createNotification)(prisma_1.prisma, {
            userId: existing.userId,
            type: status === client_1.CommentStatus.APPROVED ? "COMMENT_APPROVED" : "COMMENT_REJECTED",
            title: status === client_1.CommentStatus.APPROVED ? "Comment approved" : "Comment rejected",
            message: status === client_1.CommentStatus.APPROVED
                ? "Your comment is now visible on the article."
                : "Your comment was rejected by a moderator.",
        });
    }
    await (0, audit_1.writeAudit)({
        req,
        action: "COMMENT_STATUS_CHANGE",
        entityType: "Comment",
        entityId: comment.id,
        oldData: { status: existing.status },
        newData: { status: comment.status },
    });
    (0, http_1.sendSuccess)(res, mapComment(comment));
});
// DELETE /api/comments/:id — owner or moderator
router.delete("/:id", auth_1.authenticate, async (req, res) => {
    const existing = await prisma_1.prisma.comment.findUnique({
        where: { id: String(req.params.id) },
        select: { id: true, userId: true, articleId: true, content: true },
    });
    if (!existing)
        throw (0, errors_1.notFound)("Comment");
    if (existing.userId !== req.user.id && !isModerator(req.user)) {
        throw (0, errors_1.forbidden)("You cannot delete this comment");
    }
    await prisma_1.prisma.comment.delete({ where: { id: existing.id } });
    await (0, audit_1.writeAudit)({
        req,
        action: "COMMENT_DELETE",
        entityType: "Comment",
        entityId: existing.id,
        oldData: { articleId: existing.articleId, userId: existing.userId },
    });
    (0, http_1.sendSuccess)(res, { message: "Comment deleted", id: existing.id });
});
exports.default = router;
//# sourceMappingURL=comment.routes.js.map