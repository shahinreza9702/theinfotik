"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.articleInclude = void 0;
exports.mapArticle = mapArticle;
exports.mapArticleListItem = mapArticleListItem;
exports.canManageArticle = canManageArticle;
exports.resolveTagIds = resolveTagIds;
exports.createArticle = createArticle;
exports.updateArticle = updateArticle;
exports.transitionArticleStatus = transitionArticleStatus;
exports.buildArticleWhere = buildArticleWhere;
exports.articleOrderBy = articleOrderBy;
exports.getPublishedArticleBySlugOrId = getPublishedArticleBySlugOrId;
const client_1 = require("@prisma/client");
const prisma_1 = require("../../database/prisma");
const errors_1 = require("../../utils/errors");
const sanitize_1 = require("../../utils/sanitize");
const slug_1 = require("../../utils/slug");
exports.articleInclude = {
    author: { select: { id: true, name: true, username: true, avatarUrl: true, bio: true, role: true } },
    reviewer: { select: { id: true, name: true, username: true } },
    category: { select: { id: true, name: true, slug: true, description: true } },
    coverImage: { select: { id: true, url: true, altText: true, width: true, height: true, fileName: true } },
    tags: {
        include: { tag: { select: { id: true, name: true, slug: true } } },
        orderBy: { tag: { name: "asc" } },
    },
    _count: { select: { comments: true, bookmarks: true, views: true } },
};
function mapArticle(article) {
    const { tags, coverImage, ...rest } = article;
    return {
        ...rest,
        coverImage: coverImage
            ? { ...coverImage, alt: coverImage.altText || article.title }
            : null,
        imageUrl: coverImage?.url ?? null,
        imageAlt: coverImage?.altText || article.title,
        tags: tags.map((entry) => entry.tag),
    };
}
function mapArticleListItem(article) {
    const mapped = mapArticle(article);
    // Keep list payloads lean; detail endpoints return the full content
    const { content: _content, ...rest } = mapped;
    return rest;
}
function isStaff(user) {
    return Boolean(user && [client_1.Role.EDITOR, client_1.Role.ADMIN, client_1.Role.SUPER_ADMIN].includes(user.role));
}
function canManageArticle(user, article) {
    if (!user)
        return false;
    if (isStaff(user))
        return true;
    if (user.id === article.authorId && [client_1.ArticleStatus.DRAFT, client_1.ArticleStatus.REJECTED].includes(article.status)) {
        return true;
    }
    return false;
}
async function resolveTagIds(tx, rawTags) {
    const tagIds = new Set();
    for (const raw of rawTags) {
        let id;
        let name;
        if (typeof raw === "string") {
            name = raw.trim();
            if (!name)
                continue;
            // Allow passing an existing tag id directly
            const byId = await tx.tag.findUnique({ where: { id: name }, select: { id: true } });
            if (byId) {
                tagIds.add(byId.id);
                continue;
            }
        }
        else if (raw && typeof raw === "object") {
            const obj = raw;
            if (typeof obj.id === "string" && obj.id.trim())
                id = obj.id.trim();
            if (typeof obj.name === "string" && obj.name.trim())
                name = obj.name.trim();
            if (id) {
                const byId = await tx.tag.findUnique({ where: { id }, select: { id: true } });
                if (byId) {
                    tagIds.add(byId.id);
                    continue;
                }
                if (!name)
                    continue;
            }
        }
        else {
            continue;
        }
        if (!name)
            continue;
        const cleanName = (0, sanitize_1.plainText)(name).slice(0, 60);
        if (!cleanName)
            continue;
        const baseSlug = (0, slug_1.slugify)(cleanName) || "tag";
        const existing = await tx.tag.findFirst({
            where: {
                OR: [
                    { slug: baseSlug },
                    { name: { equals: cleanName, mode: "insensitive" } },
                ],
            },
            select: { id: true },
        });
        if (existing) {
            tagIds.add(existing.id);
            continue;
        }
        // Upsert: create with a unique slug (case-insensitive names collapse to the same slug)
        let slug = baseSlug;
        let counter = 1;
        while (await tx.tag.findUnique({ where: { slug }, select: { id: true } })) {
            counter += 1;
            slug = `${baseSlug}-${counter}`;
        }
        try {
            const created = await tx.tag.create({ data: { name: cleanName, slug }, select: { id: true } });
            tagIds.add(created.id);
        }
        catch (error) {
            if (error instanceof client_1.Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
                const raced = await tx.tag.findFirst({
                    where: { OR: [{ slug }, { name: { equals: cleanName, mode: "insensitive" } }] },
                    select: { id: true },
                });
                if (raced)
                    tagIds.add(raced.id);
                else
                    throw error;
            }
            else {
                throw error;
            }
        }
    }
    return Array.from(tagIds);
}
async function createArticle(user, input) {
    const status = input.status ?? client_1.ArticleStatus.DRAFT;
    if (user.role === client_1.Role.AUTHOR && ![client_1.ArticleStatus.DRAFT, client_1.ArticleStatus.PENDING_REVIEW].includes(status)) {
        throw (0, errors_1.forbidden)("Authors can only save drafts or submit for review");
    }
    if (status === client_1.ArticleStatus.ARCHIVED)
        throw new errors_1.AppError(422, "Cannot create an archived article", "VALIDATION_ERROR");
    const category = await prisma_1.prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } });
    if (!category)
        throw new errors_1.AppError(422, "Selected category does not exist", "VALIDATION_ERROR");
    if (input.coverImageId) {
        const media = await prisma_1.prisma.media.findUnique({ where: { id: input.coverImageId }, select: { id: true } });
        if (!media)
            throw new errors_1.AppError(422, "Selected cover image does not exist", "VALIDATION_ERROR");
    }
    const content = (0, sanitize_1.sanitizeRichText)(input.content);
    const title = (0, sanitize_1.plainText)(input.title);
    const excerpt = input.excerpt ? (0, sanitize_1.plainText)(input.excerpt) : (0, sanitize_1.makeExcerpt)(content);
    const publishedAt = status === client_1.ArticleStatus.PUBLISHED ? new Date() : null;
    return prisma_1.prisma.$transaction(async (tx) => {
        const slug = await (0, slug_1.generateUniqueArticleSlug)(tx, input.slug || title);
        const tagIds = await resolveTagIds(tx, input.tags ?? []);
        const article = await tx.article.create({
            data: {
                title,
                slug,
                excerpt,
                content,
                categoryId: input.categoryId,
                coverImageId: input.coverImageId || null,
                authorId: user.id,
                reviewerId: status === client_1.ArticleStatus.PUBLISHED || status === client_1.ArticleStatus.APPROVED ? user.id : null,
                status,
                seoTitle: input.seoTitle ? (0, sanitize_1.plainText)(input.seoTitle) : null,
                seoDescription: input.seoDescription ? (0, sanitize_1.plainText)(input.seoDescription) : null,
                canonicalUrl: input.canonicalUrl || null,
                isBreaking: input.isBreaking ?? false,
                isFeatured: input.isFeatured ?? false,
                publishedAt,
                tags: { create: tagIds.map((tagId) => ({ tagId })) },
            },
            include: exports.articleInclude,
        });
        return article;
    });
}
async function updateArticle(user, articleId, input) {
    const existing = await prisma_1.prisma.article.findUnique({ where: { id: articleId }, include: { tags: true } });
    if (!existing)
        throw (0, errors_1.notFound)("Article");
    if (!canManageArticle(user, existing))
        throw (0, errors_1.forbidden)("You cannot edit this article");
    if (input.categoryId) {
        const category = await prisma_1.prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } });
        if (!category)
            throw new errors_1.AppError(422, "Selected category does not exist", "VALIDATION_ERROR");
    }
    if (input.coverImageId) {
        const media = await prisma_1.prisma.media.findUnique({ where: { id: input.coverImageId }, select: { id: true } });
        if (!media)
            throw new errors_1.AppError(422, "Selected cover image does not exist", "VALIDATION_ERROR");
    }
    const data = {};
    if (input.title !== undefined)
        data.title = (0, sanitize_1.plainText)(input.title);
    if (input.content !== undefined) {
        data.content = (0, sanitize_1.sanitizeRichText)(input.content);
        if (input.excerpt === undefined && !existing.excerpt) {
            data.excerpt = (0, sanitize_1.makeExcerpt)(data.content);
        }
    }
    if (input.excerpt !== undefined)
        data.excerpt = input.excerpt ? (0, sanitize_1.plainText)(input.excerpt) : (0, sanitize_1.makeExcerpt)(data.content ?? existing.content);
    if (input.seoTitle !== undefined)
        data.seoTitle = input.seoTitle ? (0, sanitize_1.plainText)(input.seoTitle) : null;
    if (input.seoDescription !== undefined)
        data.seoDescription = input.seoDescription ? (0, sanitize_1.plainText)(input.seoDescription) : null;
    if (input.canonicalUrl !== undefined)
        data.canonicalUrl = input.canonicalUrl || null;
    if (input.isBreaking !== undefined)
        data.isBreaking = input.isBreaking;
    if (input.isFeatured !== undefined)
        data.isFeatured = input.isFeatured;
    if (input.categoryId !== undefined)
        data.category = { connect: { id: input.categoryId } };
    if (input.coverImageId !== undefined) {
        data.coverImage = input.coverImageId ? { connect: { id: input.coverImageId } } : { disconnect: true };
    }
    const oldSlug = existing.slug;
    const requestedSlug = input.slug ? (0, slug_1.slugify)(input.slug) : undefined;
    let slugChanged = false;
    return prisma_1.prisma.$transaction(async (tx) => {
        if (requestedSlug && requestedSlug !== existing.slug) {
            if (!isStaff(user) && existing.status === client_1.ArticleStatus.PUBLISHED) {
                throw (0, errors_1.forbidden)("Published slugs can only be changed by an editor");
            }
            if (existing.status === client_1.ArticleStatus.PUBLISHED && !isStaff(user)) {
                throw (0, errors_1.forbidden)("Published articles can only be edited by an editor");
            }
            const newSlug = await (0, slug_1.generateUniqueArticleSlug)(tx, requestedSlug, existing.id);
            data.slug = newSlug;
            slugChanged = newSlug !== existing.slug;
            if (slugChanged && existing.status === client_1.ArticleStatus.PUBLISHED) {
                // Preserve the old URL so it can be resolved/redirected
                await tx.articleSlugHistory.upsert({
                    where: { slug: oldSlug },
                    create: { slug: oldSlug, articleId: existing.id },
                    update: { articleId: existing.id },
                });
            }
        }
        if (input.tags !== undefined) {
            const tagIds = await resolveTagIds(tx, input.tags ?? []);
            data.tags = {
                deleteMany: {},
                create: tagIds.map((tagId) => ({ tagId })),
            };
        }
        return tx.article.update({ where: { id: existing.id }, data, include: exports.articleInclude });
    });
}
const ALLOWED_TRANSITIONS = {
    DRAFT: [client_1.ArticleStatus.PENDING_REVIEW],
    PENDING_REVIEW: [client_1.ArticleStatus.APPROVED, client_1.ArticleStatus.REJECTED, client_1.ArticleStatus.DRAFT],
    APPROVED: [client_1.ArticleStatus.PUBLISHED, client_1.ArticleStatus.REJECTED],
    REJECTED: [client_1.ArticleStatus.DRAFT, client_1.ArticleStatus.PENDING_REVIEW],
    PUBLISHED: [client_1.ArticleStatus.ARCHIVED],
    ARCHIVED: [client_1.ArticleStatus.PUBLISHED],
};
async function transitionArticleStatus(user, articleId, nextStatus, note) {
    const existing = await prisma_1.prisma.article.findUnique({ where: { id: articleId } });
    if (!existing)
        throw (0, errors_1.notFound)("Article");
    if (nextStatus === existing.status)
        throw (0, errors_1.conflict)(`Article is already ${nextStatus}`);
    if (!ALLOWED_TRANSITIONS[existing.status].includes(nextStatus)) {
        throw new errors_1.AppError(409, `Invalid status transition from ${existing.status} to ${nextStatus}`, "INVALID_TRANSITION");
    }
    const staff = isStaff(user);
    const isOwner = user.id === existing.authorId;
    switch (nextStatus) {
        case client_1.ArticleStatus.PENDING_REVIEW:
            if (!staff && !(isOwner && [client_1.ArticleStatus.DRAFT, client_1.ArticleStatus.REJECTED].includes(existing.status))) {
                throw (0, errors_1.forbidden)("Only the author can submit this article for review");
            }
            break;
        case client_1.ArticleStatus.DRAFT:
            if (!staff && !isOwner)
                throw (0, errors_1.forbidden)("Only the author or an editor can return this article to draft");
            break;
        case client_1.ArticleStatus.APPROVED:
        case client_1.ArticleStatus.REJECTED:
        case client_1.ArticleStatus.ARCHIVED:
            if (!staff)
                throw (0, errors_1.forbidden)("Editor role required for review actions");
            break;
        case client_1.ArticleStatus.PUBLISHED:
            if (!staff)
                throw (0, errors_1.forbidden)("Editor role required to publish");
            break;
    }
    const data = { status: nextStatus };
    if ([client_1.ArticleStatus.APPROVED, client_1.ArticleStatus.REJECTED].includes(nextStatus)) {
        data.reviewer = { connect: { id: user.id } };
    }
    if (nextStatus === client_1.ArticleStatus.PUBLISHED) {
        data.publishedAt = existing.publishedAt ?? new Date();
        data.reviewer = { connect: { id: user.id } };
    }
    if (nextStatus === client_1.ArticleStatus.PENDING_REVIEW) {
        data.reviewer = { disconnect: true };
    }
    return prisma_1.prisma.$transaction(async (tx) => {
        const updated = await tx.article.update({
            where: { id: existing.id },
            data,
            include: exports.articleInclude,
        });
        const titleByStatus = {
            PENDING_REVIEW: {
                type: "ARTICLE_SUBMITTED",
                title: "Article submitted for review",
                message: `"${existing.title}" has been submitted for editorial review.`,
            },
            APPROVED: {
                type: "ARTICLE_APPROVED",
                title: "Article approved",
                message: `"${existing.title}" was approved${note ? `: ${note}` : "."}`,
            },
            REJECTED: {
                type: "ARTICLE_REJECTED",
                title: "Article needs revision",
                message: `"${existing.title}" was returned for revision${note ? `: ${note}` : "."}`,
            },
            PUBLISHED: {
                type: "ARTICLE_PUBLISHED",
                title: "Article published",
                message: `"${existing.title}" is now live.`,
            },
        };
        const notification = titleByStatus[nextStatus];
        if (notification) {
            await tx.notification.create({
                data: {
                    userId: existing.authorId,
                    type: notification.type,
                    title: notification.title,
                    message: notification.message,
                },
            });
        }
        return updated;
    });
}
function buildArticleWhere(query, viewer) {
    const where = {};
    const staff = isStaff(viewer);
    const adminMode = staff && (query.scope === "admin" || query.status !== undefined || query.mine === true);
    const validStatus = (value) => {
        if (!Object.values(client_1.ArticleStatus).includes(value)) {
            throw new errors_1.AppError(422, "Invalid article status", "VALIDATION_ERROR");
        }
        return value;
    };
    if (query.mine) {
        if (!viewer)
            throw new errors_1.AppError(401, "Authentication required", "UNAUTHORIZED");
        where.authorId = viewer.id;
        if (query.status && query.status !== "ALL")
            where.status = validStatus(query.status);
    }
    else if (adminMode) {
        if (query.status && query.status !== "ALL")
            where.status = validStatus(query.status);
    }
    else {
        where.status = client_1.ArticleStatus.PUBLISHED;
    }
    if (query.featured)
        where.isFeatured = true;
    if (query.category)
        where.category = { slug: query.category };
    if (query.tag)
        where.tags = { some: { tag: { slug: query.tag } } };
    if (query.author) {
        where.author = { OR: [{ username: query.author }, { id: query.author }] };
    }
    if (query.q) {
        const q = query.q.trim();
        where.OR = [
            { title: { contains: q, mode: "insensitive" } },
            { excerpt: { contains: q, mode: "insensitive" } },
            { content: { contains: q, mode: "insensitive" } },
            { tags: { some: { tag: { name: { contains: q, mode: "insensitive" } } } } },
        ];
    }
    return where;
}
function articleOrderBy(sort) {
    switch (sort) {
        case "oldest":
            return [{ publishedAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }];
        case "popular":
            return [{ viewCount: "desc" }, { publishedAt: "desc" }];
        case "title":
            return [{ title: "asc" }];
        case "created":
            return [{ createdAt: "desc" }];
        case "latest":
        default:
            return [{ publishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }];
    }
}
async function getPublishedArticleBySlugOrId(slugOrId) {
    const article = await prisma_1.prisma.article.findFirst({
        where: { slug: slugOrId, status: client_1.ArticleStatus.PUBLISHED },
        include: exports.articleInclude,
    });
    if (article)
        return { article, canonicalSlug: article.slug, redirected: false };
    // Resolve legacy slugs kept in history
    const history = await prisma_1.prisma.articleSlugHistory.findUnique({
        where: { slug: slugOrId },
        include: { article: { include: exports.articleInclude } },
    });
    if (history && history.article.status === client_1.ArticleStatus.PUBLISHED) {
        return { article: history.article, canonicalSlug: history.article.slug, redirected: true };
    }
    return null;
}
//# sourceMappingURL=article.service.js.map