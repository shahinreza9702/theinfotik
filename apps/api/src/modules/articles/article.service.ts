import { ArticleStatus, Prisma, Role } from "@prisma/client";
import { prisma } from "../../database/prisma";
import { AuthUser } from "../../types/express";
import { AppError, conflict, forbidden, notFound } from "../../utils/errors";
import { makeExcerpt, plainText, sanitizeRichText, stripHtml } from "../../utils/sanitize";
import { generateUniqueArticleSlug, slugify } from "../../utils/slug";

export const articleInclude = {
  author: { select: { id: true, name: true, username: true, avatarUrl: true, bio: true, role: true } },
  reviewer: { select: { id: true, name: true, username: true } },
  category: { select: { id: true, name: true, slug: true, description: true } },
  coverImage: { select: { id: true, url: true, altText: true, width: true, height: true, fileName: true } },
  tags: {
    include: { tag: { select: { id: true, name: true, slug: true } } },
    orderBy: { tag: { name: "asc" } },
  },
  _count: { select: { comments: true, bookmarks: true, views: true } },
} satisfies Prisma.ArticleInclude;

type ArticleWithRelations = Prisma.ArticleGetPayload<{ include: typeof articleInclude }>;

export function mapArticle(article: ArticleWithRelations) {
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

export function mapArticleListItem(article: ArticleWithRelations) {
  const mapped = mapArticle(article);
  // Keep list payloads lean; detail endpoints return the full content
  const { content: _content, ...rest } = mapped;
  return rest;
}

function isStaff(user?: AuthUser | null): boolean {
  return Boolean(user && ([Role.EDITOR, Role.ADMIN, Role.SUPER_ADMIN] as Role[]).includes(user.role));
}

function detectVideoProvider(url: string | null | undefined): "youtube" | "vimeo" | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id ? "youtube" : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      const hasId =
        Boolean(parsed.searchParams.get("v")) ||
        /^\/(?:embed|shorts|live|v)\/[a-zA-Z0-9_-]+/.test(parsed.pathname);
      return hasId ? "youtube" : null;
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      return /^\/(?:video\/)?\d+(?:\/|$)/.test(parsed.pathname) ? "vimeo" : null;
    }
  } catch {
    return null;
  }
  return null;
}

function requireVideoProvider(url: string | null | undefined): "youtube" | "vimeo" {
  const provider = detectVideoProvider(url);
  if (!provider) {
    throw new AppError(
      422,
      "A valid YouTube or Vimeo video URL is required for video stories",
      "VALIDATION_ERROR"
    );
  }
  return provider;
}

export function canManageArticle(user: AuthUser | undefined, article: { authorId: string; status: ArticleStatus }): boolean {
  if (!user) return false;
  if (isStaff(user)) return true;
  if (user.id === article.authorId && ([ArticleStatus.DRAFT, ArticleStatus.REJECTED] as ArticleStatus[]).includes(article.status)) {
    return true;
  }
  return false;
}

export async function resolveTagIds(tx: Prisma.TransactionClient, rawTags: unknown[]): Promise<string[]> {
  const tagIds = new Set<string>();

  for (const raw of rawTags) {
    let id: string | undefined;
    let name: string | undefined;
    if (typeof raw === "string") {
      name = raw.trim();
      if (!name) continue;
      // Allow passing an existing tag id directly
      const byId = await tx.tag.findUnique({ where: { id: name }, select: { id: true } });
      if (byId) {
        tagIds.add(byId.id);
        continue;
      }
    } else if (raw && typeof raw === "object") {
      const obj = raw as { id?: unknown; name?: unknown };
      if (typeof obj.id === "string" && obj.id.trim()) id = obj.id.trim();
      if (typeof obj.name === "string" && obj.name.trim()) name = obj.name.trim();
      if (id) {
        const byId = await tx.tag.findUnique({ where: { id }, select: { id: true } });
        if (byId) {
          tagIds.add(byId.id);
          continue;
        }
        if (!name) continue;
      }
    } else {
      continue;
    }

    if (!name) continue;
    const cleanName = plainText(name).slice(0, 60);
    if (!cleanName) continue;
    const baseSlug = slugify(cleanName) || "tag";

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
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const raced = await tx.tag.findFirst({
          where: { OR: [{ slug }, { name: { equals: cleanName, mode: "insensitive" } }] },
          select: { id: true },
        });
        if (raced) tagIds.add(raced.id);
        else throw error;
      } else {
        throw error;
      }
    }
  }

  return Array.from(tagIds);
}

export interface CreateArticleInput {
  title: string;
  slug?: string;
  excerpt?: string | null;
  content?: string;
  categoryId: string;
  coverImageId?: string | null;
  tags?: unknown[];
  seoTitle?: string | null;
  seoDescription?: string | null;
  canonicalUrl?: string | null;
  isBreaking?: boolean;
  isFeatured?: boolean;
  isHero?: boolean;
  isMagazine?: boolean;
  heroOrder?: number | null;
  featuredOrder?: number | null;
  magazineOrder?: number | null;
  contentType?: string;
  videoUrl?: string | null;
  videoProvider?: string | null;
  videoDuration?: number | null;
  videoTranscript?: string | null;
  status?: ArticleStatus;
}

export async function createArticle(user: AuthUser, input: CreateArticleInput) {
  const status: ArticleStatus = input.status ?? ArticleStatus.DRAFT;
  if (user.role === Role.AUTHOR && !([ArticleStatus.DRAFT, ArticleStatus.PENDING_REVIEW] as ArticleStatus[]).includes(status)) {
    throw forbidden("Authors can only save drafts or submit for review");
  }
  if (status === ArticleStatus.ARCHIVED) throw new AppError(422, "Cannot create an archived article", "VALIDATION_ERROR");

  const category = await prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } });
  if (!category) throw new AppError(422, "Selected category does not exist", "VALIDATION_ERROR");

  if (input.coverImageId) {
    const media = await prisma.media.findUnique({ where: { id: input.coverImageId }, select: { id: true } });
    if (!media) throw new AppError(422, "Selected cover image does not exist", "VALIDATION_ERROR");
  }

  const contentType = input.contentType === "VIDEO" ? "VIDEO" : "ARTICLE";
  const content = sanitizeRichText(input.content ?? "");
  if (contentType === "ARTICLE" && stripHtml(content).length < 10) {
    throw new AppError(422, "Article content must be at least 10 characters", "VALIDATION_ERROR");
  }
  const videoUrl = contentType === "VIDEO" ? input.videoUrl?.trim() || null : null;
  const videoProvider = contentType === "VIDEO" ? requireVideoProvider(videoUrl) : null;
  const videoTranscript =
    contentType === "VIDEO" && input.videoTranscript ? plainText(input.videoTranscript) : null;
  const title = plainText(input.title);
  const excerpt = input.excerpt
    ? plainText(input.excerpt)
    : makeExcerpt(contentType === "VIDEO" ? videoTranscript ?? "" : content) || null;
  const publishedAt = status === ArticleStatus.PUBLISHED ? new Date() : null;

  return prisma.$transaction(async (tx) => {
    const slug = await generateUniqueArticleSlug(tx, input.slug || title);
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
        reviewerId: status === ArticleStatus.PUBLISHED || status === ArticleStatus.APPROVED ? user.id : null,
        status,
        seoTitle: input.seoTitle ? plainText(input.seoTitle) : null,
        seoDescription: input.seoDescription ? plainText(input.seoDescription) : null,
        canonicalUrl: input.canonicalUrl || null,
        isBreaking: input.isBreaking ?? false,
        isFeatured: input.isFeatured ?? false,
        isHero: input.isHero ?? false,
        isMagazine: input.isMagazine ?? false,
        contentType: contentType as any,
        heroOrder: input.heroOrder ?? null,
        featuredOrder: input.featuredOrder ?? null,
        magazineOrder: input.magazineOrder ?? null,
        videoUrl,
        videoProvider,
        videoDuration: contentType === "VIDEO" ? input.videoDuration ?? null : null,
        videoTranscript,
        publishedAt,
        tags: { create: tagIds.map((tagId) => ({ tagId })) },
      },
      include: articleInclude,
    });
    return article;
  });
}

export interface UpdateArticleInput extends Partial<CreateArticleInput> {
  coverImageId?: string | null;
}

export async function updateArticle(user: AuthUser, articleId: string, input: UpdateArticleInput) {
  const existing = await prisma.article.findUnique({ where: { id: articleId }, include: { tags: true } });
  if (!existing) throw notFound("Article");
  if (!canManageArticle(user, existing)) throw forbidden("You cannot edit this article");

  if (input.categoryId) {
    const category = await prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } });
    if (!category) throw new AppError(422, "Selected category does not exist", "VALIDATION_ERROR");
  }
  if (input.coverImageId) {
    const media = await prisma.media.findUnique({ where: { id: input.coverImageId }, select: { id: true } });
    if (!media) throw new AppError(422, "Selected cover image does not exist", "VALIDATION_ERROR");
  }

  const data: Prisma.ArticleUpdateInput = {};

  const sanitizedContent =
    input.content !== undefined ? sanitizeRichText(input.content) : undefined;
  const nextContentType = input.contentType ?? existing.contentType;
  const nextContent = sanitizedContent ?? existing.content;
  if (
    (input.content !== undefined || input.contentType !== undefined) &&
    nextContentType === "ARTICLE" &&
    stripHtml(nextContent).length < 10
  ) {
    throw new AppError(422, "Article content must be at least 10 characters", "VALIDATION_ERROR");
  }

  const videoChanged = input.videoUrl !== undefined || input.contentType !== undefined;
  const nextVideoUrl =
    input.videoUrl !== undefined ? input.videoUrl?.trim() || null : existing.videoUrl;
  const nextVideoProvider =
    nextContentType === "VIDEO" && videoChanged ? requireVideoProvider(nextVideoUrl) : undefined;
  const nextVideoTranscript =
    input.videoTranscript !== undefined
      ? input.videoTranscript
        ? plainText(input.videoTranscript)
        : null
      : existing.videoTranscript;

  if (input.title !== undefined) data.title = plainText(input.title);
  if (sanitizedContent !== undefined) {
    data.content = sanitizedContent;
    if (input.excerpt === undefined && !existing.excerpt) {
      data.excerpt = makeExcerpt(sanitizedContent) || null;
    }
  }
  if (input.excerpt !== undefined) {
    const excerptSource =
      nextContentType === "VIDEO"
        ? nextVideoTranscript ?? ""
        : (data.content as string | undefined) ?? nextContent;
    data.excerpt = input.excerpt ? plainText(input.excerpt) : makeExcerpt(excerptSource) || null;
  }
  if (input.seoTitle !== undefined) data.seoTitle = input.seoTitle ? plainText(input.seoTitle) : null;
  if (input.seoDescription !== undefined) data.seoDescription = input.seoDescription ? plainText(input.seoDescription) : null;
  if (input.canonicalUrl !== undefined) data.canonicalUrl = input.canonicalUrl || null;
  if (input.isBreaking !== undefined) data.isBreaking = input.isBreaking;
  if (input.isFeatured !== undefined) data.isFeatured = input.isFeatured;
  if (input.isHero !== undefined) data.isHero = input.isHero;
  if (input.isMagazine !== undefined) data.isMagazine = input.isMagazine;
  if (input.contentType !== undefined) data.contentType = input.contentType as any;
  if (input.heroOrder !== undefined) data.heroOrder = input.heroOrder ?? null;
  if (input.featuredOrder !== undefined) data.featuredOrder = input.featuredOrder ?? null;
  if (input.magazineOrder !== undefined) data.magazineOrder = input.magazineOrder ?? null;
  if (nextContentType === "VIDEO") {
    if (videoChanged) {
      data.videoUrl = nextVideoUrl ?? null;
      data.videoProvider = nextVideoProvider ?? null;
    }
    if (input.videoDuration !== undefined) data.videoDuration = input.videoDuration ?? null;
    if (input.videoTranscript !== undefined) data.videoTranscript = nextVideoTranscript;
  } else if (input.contentType === "ARTICLE") {
    data.videoUrl = null;
    data.videoProvider = null;
    data.videoDuration = null;
    data.videoTranscript = null;
  }
  if (input.categoryId !== undefined) data.category = { connect: { id: input.categoryId } };
  if (input.coverImageId !== undefined) {
    data.coverImage = input.coverImageId ? { connect: { id: input.coverImageId } } : { disconnect: true };
  }

  const oldSlug = existing.slug;
  const requestedSlug = input.slug ? slugify(input.slug) : undefined;
  let slugChanged = false;

  return prisma.$transaction(async (tx) => {
    if (requestedSlug && requestedSlug !== existing.slug) {
      if (!isStaff(user) && existing.status === ArticleStatus.PUBLISHED) {
        throw forbidden("Published slugs can only be changed by an editor");
      }
      if (existing.status === ArticleStatus.PUBLISHED && !isStaff(user)) {
        throw forbidden("Published articles can only be edited by an editor");
      }
      const newSlug = await generateUniqueArticleSlug(tx, requestedSlug, existing.id);
      data.slug = newSlug;
      slugChanged = newSlug !== existing.slug;
      if (slugChanged && existing.status === ArticleStatus.PUBLISHED) {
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

    return tx.article.update({ where: { id: existing.id }, data, include: articleInclude });
  });
}

const ALLOWED_TRANSITIONS: Record<ArticleStatus, ArticleStatus[]> = {
  DRAFT: [ArticleStatus.PENDING_REVIEW],
  PENDING_REVIEW: [ArticleStatus.APPROVED, ArticleStatus.REJECTED, ArticleStatus.DRAFT],
  APPROVED: [ArticleStatus.PUBLISHED, ArticleStatus.REJECTED],
  REJECTED: [ArticleStatus.DRAFT, ArticleStatus.PENDING_REVIEW],
  PUBLISHED: [ArticleStatus.ARCHIVED],
  ARCHIVED: [ArticleStatus.PUBLISHED],
};

export async function transitionArticleStatus(
  user: AuthUser,
  articleId: string,
  nextStatus: ArticleStatus,
  note?: string
) {
  const existing = await prisma.article.findUnique({ where: { id: articleId } });
  if (!existing) throw notFound("Article");
  if (nextStatus === existing.status) throw conflict(`Article is already ${nextStatus}`);

  if (!ALLOWED_TRANSITIONS[existing.status].includes(nextStatus)) {
    throw new AppError(
      409,
      `Invalid status transition from ${existing.status} to ${nextStatus}`,
      "INVALID_TRANSITION"
    );
  }

  const staff = isStaff(user);
  const isOwner = user.id === existing.authorId;

  switch (nextStatus) {
    case ArticleStatus.PENDING_REVIEW:
      if (!staff && !(isOwner && ([ArticleStatus.DRAFT, ArticleStatus.REJECTED] as ArticleStatus[]).includes(existing.status))) {
        throw forbidden("Only the author can submit this article for review");
      }
      break;
    case ArticleStatus.DRAFT:
      if (!staff && !isOwner) throw forbidden("Only the author or an editor can return this article to draft");
      break;
    case ArticleStatus.APPROVED:
    case ArticleStatus.REJECTED:
    case ArticleStatus.ARCHIVED:
      if (!staff) throw forbidden("Editor role required for review actions");
      break;
    case ArticleStatus.PUBLISHED:
      if (!staff) throw forbidden("Editor role required to publish");
      break;
  }

  const data: Prisma.ArticleUpdateInput = { status: nextStatus };
  if (([ArticleStatus.APPROVED, ArticleStatus.REJECTED] as ArticleStatus[]).includes(nextStatus)) {
    data.reviewer = { connect: { id: user.id } };
  }
  if (nextStatus === ArticleStatus.PUBLISHED) {
    data.publishedAt = existing.publishedAt ?? new Date();
    data.reviewer = { connect: { id: user.id } };
  }
  if (nextStatus === ArticleStatus.PENDING_REVIEW) {
    data.reviewer = { disconnect: true };
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.article.update({
      where: { id: existing.id },
      data,
      include: articleInclude,
    });

    const titleByStatus: Partial<Record<ArticleStatus, { type: "ARTICLE_APPROVED" | "ARTICLE_REJECTED" | "ARTICLE_PUBLISHED" | "ARTICLE_SUBMITTED"; title: string; message: string }>> = {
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

export function buildArticleWhere(
  query: {
    category?: string;
    tag?: string;
    author?: string;
    q?: string;
    status?: string;
    mine?: boolean;
    scope?: string;
    featured?: boolean;
    contentType?: string;
    isHero?: boolean;
    isMagazine?: boolean;
  },
  viewer?: AuthUser | null
): Prisma.ArticleWhereInput {
  const where: Prisma.ArticleWhereInput = {};
  const staff = isStaff(viewer);

  const adminMode = staff && (query.scope === "admin" || query.status !== undefined || query.mine === true);
  const validStatus = (value: string): ArticleStatus => {
    if (!Object.values(ArticleStatus).includes(value as ArticleStatus)) {
      throw new AppError(422, "Invalid article status", "VALIDATION_ERROR");
    }
    return value as ArticleStatus;
  };

  if (query.mine) {
    if (!viewer) throw new AppError(401, "Authentication required", "UNAUTHORIZED");
    where.authorId = viewer.id;
    if (query.status && query.status !== "ALL") where.status = validStatus(query.status);
  } else if (adminMode) {
    if (query.status && query.status !== "ALL") where.status = validStatus(query.status);
  } else {
    where.status = ArticleStatus.PUBLISHED;
  }

  if (query.featured) where.isFeatured = true;

  if (query.contentType) where.contentType = query.contentType as any;
  if (query.isHero) where.isHero = true;
  if (query.isMagazine) where.isMagazine = true;

  if (query.category) where.category = { slug: query.category };
  if (query.tag) where.tags = { some: { tag: { slug: query.tag } } };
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

export function articleOrderBy(sort?: string): Prisma.ArticleOrderByWithRelationInput[] {
  switch (sort) {
    case "oldest":
      return [{ publishedAt: "asc" }, { createdAt: "asc" }];
    case "popular":
      return [{ viewCount: "desc" }, { publishedAt: "desc" }];
    case "title":
      return [{ title: "asc" }];
    case "created":
      return [{ createdAt: "desc" }];
    case "latest":
    default:
      return [{ publishedAt: "desc" }, { createdAt: "desc" }];
  }
}

export async function getPublishedArticleBySlugOrId(slugOrId: string) {
  const article = await prisma.article.findFirst({
    where: { slug: slugOrId, status: ArticleStatus.PUBLISHED },
    include: articleInclude,
  });
  if (article) return { article, canonicalSlug: article.slug, redirected: false };

  // Resolve legacy slugs kept in history
  const history = await prisma.articleSlugHistory.findUnique({
    where: { slug: slugOrId },
    include: { article: { include: articleInclude } },
  });
  if (history && history.article.status === ArticleStatus.PUBLISHED) {
    return { article: history.article, canonicalSlug: history.article.slug, redirected: true };
  }
  return null;
}
