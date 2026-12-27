import { Router } from "express";
import { ContentType, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import { ADMIN_ROLES, authenticate, requireRole } from "../../middlewares/auth";
import { validateBody } from "../../middlewares/validate";
import { writeAudit } from "../../utils/audit";
import { AppError, notFound } from "../../utils/errors";
import { sendSuccess } from "../../utils/http";

const router = Router();

const homepageSectionSchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
  title: z.string().trim().min(1).max(120, "Title must be 1-120 characters"),
  isActive: z.boolean().optional(),
  displayOrder: z.number().int().nonnegative().optional(),
  articleLimit: z.number().int().min(1).max(100).optional(),
  layoutStyle: z.enum(["grid", "list", "lead"]).optional(),
  contentType: z.enum(["ARTICLE", "VIDEO"]).optional(),
});

const updateHomepageSectionSchema = homepageSectionSchema.partial().strict();

// GET /api/homepage-sections — public: active sections ordered
router.get("/", async (_req, res) => {
  const sections = await prisma.homepageSection.findMany({
    where: { isActive: true },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    include: {
      category: { select: { id: true, name: true, slug: true, isActive: true } },
    },
  });
  sendSuccess(res, sections);
});

// GET /api/homepage-sections/admin — admin: all sections
router.get(
  "/admin",
  authenticate,
  requireRole(...ADMIN_ROLES),
  async (_req, res) => {
    const sections = await prisma.homepageSection.findMany({
      orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
      include: {
        category: { select: { id: true, name: true, slug: true, isActive: true } },
      },
    });
    sendSuccess(res, sections);
  }
);

// POST /api/homepage-sections — create
router.post(
  "/",
  authenticate,
  requireRole(...ADMIN_ROLES),
  validateBody(homepageSectionSchema),
  async (req, res) => {
    const data = req.body as z.infer<typeof homepageSectionSchema>;

    const category = await prisma.category.findUnique({
      where: { id: data.categoryId },
      select: { id: true, isActive: true },
    });
    if (!category) throw notFound("Category");
    if (!category.isActive) throw new AppError(422, "Selected category is not active", "VALIDATION_ERROR");

    const existing = await prisma.homepageSection.findFirst({
      where: {
        categoryId: data.categoryId,
        ...(data.contentType ? { contentType: data.contentType } : {}),
      },
    });
    if (existing) {
      throw new AppError(409, "A section for this category already exists", "DUPLICATE_SECTION");
    }

    const section = await prisma.homepageSection.create({
      data: {
        categoryId: data.categoryId,
        title: data.title,
        isActive: data.isActive ?? true,
        displayOrder: data.displayOrder ?? 0,
        articleLimit: data.articleLimit ?? 6,
        layoutStyle: data.layoutStyle ?? "grid",
        contentType: data.contentType ?? null,
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    await writeAudit({
      req,
      action: "HOMEPAGE_SECTION_CREATE",
      entityType: "HomepageSection",
      entityId: section.id,
      newData: { title: section.title, categoryId: section.categoryId },
    });
    sendSuccess(res, section, undefined, 201);
  }
);

// PATCH /api/homepage-sections/:id — update
router.patch(
  "/:id",
  authenticate,
  requireRole(...ADMIN_ROLES),
  validateBody(updateHomepageSectionSchema),
  async (req, res) => {
    const id = String(req.params.id);
    const data = req.body as Partial<z.infer<typeof homepageSectionSchema>>;

    const existing = await prisma.homepageSection.findUnique({ where: { id } });
    if (!existing) throw notFound("Homepage section");

    if (data.categoryId && data.categoryId !== existing.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: data.categoryId },
        select: { id: true, isActive: true },
      });
      if (!category) throw notFound("Category");
      if (!category.isActive) throw new AppError(422, "Selected category is not active", "VALIDATION_ERROR");
    }

    const duplicate = await prisma.homepageSection.findFirst({
      where: {
        id: { not: id },
        categoryId: data.categoryId ?? existing.categoryId,
        ...(data.contentType !== undefined
          ? { contentType: data.contentType }
          : existing.contentType ? { contentType: existing.contentType } : {}),
      },
    });
    if (duplicate) {
      throw new AppError(409, "A section for this category already exists", "DUPLICATE_SECTION");
    }

    const before = { ...existing };
    const section = await prisma.homepageSection.update({
      where: { id },
      data: {
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.displayOrder !== undefined ? { displayOrder: data.displayOrder } : {}),
        ...(data.articleLimit !== undefined ? { articleLimit: data.articleLimit } : {}),
        ...(data.layoutStyle !== undefined ? { layoutStyle: data.layoutStyle } : {}),
        ...(data.contentType !== undefined ? { contentType: data.contentType } : {}),
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    await writeAudit({
      req,
      action: "HOMEPAGE_SECTION_UPDATE",
      entityType: "HomepageSection",
      entityId: section.id,
      oldData: before,
      newData: { title: section.title, categoryId: section.categoryId, isActive: section.isActive },
    });
    sendSuccess(res, section);
  }
);

// DELETE /api/homepage-sections/:id — delete
router.delete(
  "/:id",
  authenticate,
  requireRole(...ADMIN_ROLES),
  async (req, res) => {
    const id = String(req.params.id);
    const existing = await prisma.homepageSection.findUnique({ where: { id } });
    if (!existing) throw notFound("Homepage section");

    await prisma.homepageSection.delete({ where: { id } });
    await writeAudit({
      req,
      action: "HOMEPAGE_SECTION_DELETE",
      entityType: "HomepageSection",
      entityId: existing.id,
      oldData: { title: existing.title, categoryId: existing.categoryId, isActive: existing.isActive },
    });
    sendSuccess(res, { message: "Homepage section deleted", id });
  }
);

export default router;
