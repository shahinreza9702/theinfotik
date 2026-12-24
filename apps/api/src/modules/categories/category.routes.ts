import { Router } from "express";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import { ADMIN_ROLES, authenticate, optionalAuth, requireRole } from "../../middlewares/auth";
import { validateBody } from "../../middlewares/validate";
import { writeAudit } from "../../utils/audit";
import { AppError, conflict, notFound } from "../../utils/errors";
import { getPagination, paginationMeta, sendSuccess } from "../../utils/http";
import { plainText } from "../../utils/sanitize";
import { assertCategorySlugAvailable, generateUniqueCategorySlug, isReservedSlug, isValidSlug, slugify } from "../../utils/slug";
import { articleInclude, articleOrderBy, mapArticleListItem } from "../articles/article.service";
import { ArticleStatus } from "@prisma/client";

const router = Router();

const categoryInclude = {
  parent: { select: { id: true, name: true, slug: true } },
  image: { select: { id: true, url: true, altText: true } },
  _count: { select: { articles: true, children: true } },
} satisfies Prisma.CategoryInclude;

type CategoryWithRelations = Prisma.CategoryGetPayload<{ include: typeof categoryInclude }>;

function mapCategory(category: CategoryWithRelations, publishedCount?: number) {
  return {
    ...category,
    articleCount: publishedCount ?? category._count.articles,
    imageUrl: category.image?.url ?? null,
  };
}

const nullableId = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().min(1).nullable().optional()
);

const categoryFields = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().max(120).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  parentId: nullableId,
  imageId: nullableId,
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
});

const createCategorySchema = categoryFields;
const updateCategorySchema = categoryFields.partial().strict();

// GET /api/categories
router.get("/", optionalAuth, async (req, res) => {
  const staff = Boolean(req.user && ADMIN_ROLES.includes(req.user.role));
  const showAll = staff && (req.query.all === "1" || req.query.all === "true" || req.query.scope === "admin");

  const categories = await prisma.category.findMany({
    where: showAll ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: categoryInclude,
  });

  const publishedCounts = await prisma.article.groupBy({
    by: ["categoryId"],
    where: { status: ArticleStatus.PUBLISHED },
    _count: { _all: true },
  });
  const countMap = new Map(publishedCounts.map((row) => [row.categoryId, row._count._all]));

  sendSuccess(
    res,
    categories.map((category) =>
      mapCategory(category, showAll ? category._count.articles : countMap.get(category.id) ?? 0)
    )
  );
});

// GET /api/categories/id/:id — admin edit lookup
router.get("/id/:id", authenticate, requireRole(...ADMIN_ROLES), async (req, res) => {
  const category = await prisma.category.findUnique({
    where: { id: String(req.params.id) },
    include: categoryInclude,
  });
  if (!category) throw notFound("Category");
  sendSuccess(res, mapCategory(category));
});

// GET /api/categories/:slug — category landing page with paginated published articles
router.get("/:slug", async (req, res) => {
  const category = await prisma.category.findUnique({
    where: { slug: String(req.params.slug) },
    include: categoryInclude,
  });
  if (!category || !category.isActive) throw notFound("Category");

  const { page, limit, skip, take } = getPagination(req.query as Record<string, unknown>, {
    page: 1,
    limit: 12,
  });
  const sort = typeof req.query.sort === "string" ? req.query.sort : "latest";

  const where: Prisma.ArticleWhereInput = { status: ArticleStatus.PUBLISHED, categoryId: category.id };
  const [total, articles] = await Promise.all([
    prisma.article.count({ where }),
    prisma.article.findMany({ where, orderBy: articleOrderBy(sort), skip, take, include: articleInclude }),
  ]);

  sendSuccess(
    res,
    {
      category: mapCategory(category, total),
      articles: articles.map(mapArticleListItem),
    },
    paginationMeta(total, page, limit)
  );
});

// POST /api/categories
router.post("/", authenticate, requireRole(...ADMIN_ROLES), validateBody(createCategorySchema), async (req, res) => {
  const input = req.body as z.infer<typeof createCategorySchema>;
  const name = plainText(input.name);

  if (input.parentId) {
    const parent = await prisma.category.findUnique({ where: { id: input.parentId }, select: { id: true } });
    if (!parent) throw new AppError(422, "Parent category does not exist", "VALIDATION_ERROR");
  }
  if (input.imageId) {
    const image = await prisma.media.findUnique({ where: { id: input.imageId }, select: { id: true } });
    if (!image) throw new AppError(422, "Selected image does not exist", "VALIDATION_ERROR");
  }

  let slug: string;
  if (input.slug) {
    slug = slugify(input.slug);
    if (!isValidSlug(slug) || isReservedSlug(slug)) {
      throw new AppError(422, "This slug is invalid or reserved", "VALIDATION_ERROR");
    }
    await assertCategorySlugAvailable(prisma, slug).catch((error: Error) => {
      throw conflict(error.message);
    });
  } else {
    slug = await generateUniqueCategorySlug(prisma, name);
  }

  const category = await prisma.category.create({
    data: {
      name,
      slug,
      description: input.description ? plainText(input.description) : null,
      parentId: input.parentId || null,
      imageId: input.imageId || null,
      isActive: input.isActive ?? true,
      sortOrder: input.sortOrder ?? 0,
    },
    include: categoryInclude,
  });

  await writeAudit({
    req,
    action: "CATEGORY_CREATE",
    entityType: "Category",
    entityId: category.id,
    newData: category,
  });
  sendSuccess(res, mapCategory(category), undefined, 201);
});

// PATCH /api/categories/:id
router.patch("/:id", authenticate, requireRole(...ADMIN_ROLES), validateBody(updateCategorySchema), async (req, res) => {
  const existing = await prisma.category.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) throw notFound("Category");
  const input = req.body as z.infer<typeof updateCategorySchema>;

  if (input.parentId) {
    if (input.parentId === existing.id) {
      throw new AppError(422, "A category cannot be its own parent", "VALIDATION_ERROR");
    }
    let cursor: string | null | undefined = input.parentId;
    let safety = 0;
    while (cursor && safety < 50) {
      const parent: { id: string; parentId: string | null } | null = await prisma.category.findUnique({
        where: { id: cursor },
        select: { id: true, parentId: true },
      });
      if (!parent) throw new AppError(422, "Parent category does not exist", "VALIDATION_ERROR");
      if (parent.id === existing.id) {
        throw new AppError(422, "Parent selection would create a cycle", "VALIDATION_ERROR");
      }
      cursor = parent.parentId;
      safety += 1;
    }
  }
  if (input.imageId) {
    const image = await prisma.media.findUnique({ where: { id: input.imageId }, select: { id: true } });
    if (!image) throw new AppError(422, "Selected image does not exist", "VALIDATION_ERROR");
  }

  const data: Prisma.CategoryUpdateInput = {};
  if (input.name !== undefined) data.name = plainText(input.name);
  if (input.description !== undefined) data.description = input.description ? plainText(input.description) : null;
  if (input.isActive !== undefined) data.isActive = input.isActive;
  if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;
  if (input.parentId !== undefined) {
    data.parent = input.parentId ? { connect: { id: input.parentId } } : { disconnect: true };
  }
  if (input.imageId !== undefined) {
    data.image = input.imageId ? { connect: { id: input.imageId } } : { disconnect: true };
  }

  if (input.slug !== undefined) {
    const nextSlug = slugify(input.slug);
    if (nextSlug !== existing.slug) {
      if (!isValidSlug(nextSlug) || isReservedSlug(nextSlug)) {
        throw new AppError(422, "This slug is invalid or reserved", "VALIDATION_ERROR");
      }
      await assertCategorySlugAvailable(prisma, nextSlug, existing.id).catch((error: Error) => {
        throw conflict(error.message);
      });
      data.slug = nextSlug;
    }
  }

  const category = await prisma.category.update({
    where: { id: existing.id },
    data,
    include: categoryInclude,
  });
  await writeAudit({
    req,
    action: "CATEGORY_UPDATE",
    entityType: "Category",
    entityId: category.id,
    oldData: existing,
    newData: category,
  });
  sendSuccess(res, mapCategory(category));
});

// DELETE /api/categories/:id
router.delete("/:id", authenticate, requireRole(...ADMIN_ROLES), async (req, res) => {
  const existing = await prisma.category.findUnique({
    where: { id: String(req.params.id) },
    include: { _count: { select: { articles: true, children: true } } },
  });
  if (!existing) throw notFound("Category");
  if (existing._count.articles > 0) {
    throw conflict("Cannot delete a category that still has articles. Reassign them first.");
  }
  if (existing._count.children > 0) {
    throw conflict("Cannot delete a category that has subcategories.");
  }
  await prisma.category.delete({ where: { id: existing.id } });
  await writeAudit({
    req,
    action: "CATEGORY_DELETE",
    entityType: "Category",
    entityId: existing.id,
    oldData: { name: existing.name, slug: existing.slug },
  });
  sendSuccess(res, { message: "Category deleted", id: existing.id });
});

export default router;
