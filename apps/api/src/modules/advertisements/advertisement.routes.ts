import { Router } from "express";
import {
  AdvertisementPlacement,
  AdvertisementStatus,
  AdvertisementType,
  Prisma,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import { ADMIN_ROLES, authenticate, requireRole } from "../../middlewares/auth";
import { publicAdsLimiter } from "../../middlewares/rateLimit";
import { validateBody, validateQuery } from "../../middlewares/validate";
import { writeAudit } from "../../utils/audit";
import { notFound } from "../../utils/errors";
import { getPagination, paginationMeta, sendSuccess } from "../../utils/http";
import {
  mapAdminAdvertisement,
  mapPublicAdvertisement,
  prepareAdvertisementData,
  type PublicAdvertisement,
} from "./advertisement.service";

const router = Router();

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;
const PLACEMENTS = Object.values(AdvertisementPlacement);
const ADMIN_STATUSES = ["ACTIVE", "INACTIVE", "SCHEDULED", "EXPIRED"] as const;

const nullableDate = z
  .union([z.string().trim().min(1).max(40), z.null()])
  .optional()
  .transform((value) => {
    if (value === undefined) return undefined;
    if (value === null) return null;
    return new Date(value);
  })
  .refine(
    (value) => value === undefined || value === null || !Number.isNaN(value.getTime()),
    "Enter a valid date"
  );

const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();

const advertisementFields = {
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  advertiserName: z.string().trim().min(2, "Advertiser name is required").max(120),
  title: nullableText(160),
  description: nullableText(600),
  imageUrl: nullableText(2048),
  mobileImageUrl: nullableText(2048),
  targetUrl: nullableText(2048),
  htmlContent: nullableText(20000),
  placement: z.nativeEnum(AdvertisementPlacement),
  adType: z.nativeEnum(AdvertisementType).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "SCHEDULED"]).optional(),
  displayOrder: z.number().int().min(0).max(100000).optional(),
  startDate: nullableDate,
  endDate: nullableDate,
  openInNewTab: z.boolean().optional(),
  relSponsored: z.boolean().optional(),
};

const createAdvertisementSchema = z.object(advertisementFields).strict();
const updateAdvertisementSchema = z.object(advertisementFields).partial().strict();

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  q: z.string().trim().max(120).optional(),
  placement: z.nativeEnum(AdvertisementPlacement).optional(),
  status: z.enum(ADMIN_STATUSES).optional(),
});

const publicQuerySchema = z.object({
  placement: z.nativeEnum(AdvertisementPlacement).optional(),
  placements: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((value, ctx) => {
      if (!value) return undefined;
      const items = value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      const invalid = items.filter((item) => !(PLACEMENTS as string[]).includes(item));
      if (invalid.length > 0) {
        ctx.addIssue({ code: "custom", message: "Invalid placements" });
        return z.NEVER;
      }
      return items as AdvertisementPlacement[];
    }),
});

const statusToggleSchema = z
  .object({
    status: z.enum(["ACTIVE", "INACTIVE"]),
  })
  .strict();

function ensureId(id: string) {
  if (!OBJECT_ID_RE.test(id)) throw notFound("Advertisement");
}

function dedupeAdjacent(ads: PublicAdvertisement[]): PublicAdvertisement[] {
  const result: PublicAdvertisement[] = [];
  for (const ad of ads) {
    const previous = result[result.length - 1];
    if (previous) {
      const sameImage =
        previous.imageUrl &&
        ad.imageUrl &&
        previous.imageUrl === ad.imageUrl &&
        previous.targetUrl === ad.targetUrl;
      const sameHtml = previous.htmlContent && ad.htmlContent === previous.htmlContent;
      if (sameImage || sameHtml) continue;
    }
    result.push(ad);
  }
  return result;
}

async function getAdsEnabled(): Promise<boolean> {
  const setting = await prisma.siteSetting.findUnique({ where: { key: "ads_enabled" } });
  if (!setting) return true;
  return setting.value.toLowerCase() !== "false";
}

// GET /api/advertisements/public — public eligible ads (active + in date range + valid).
// With ?placement= returns an array; without (or with ?placements=a,b) returns a map.
router.get("/public", publicAdsLimiter, validateQuery(publicQuerySchema), async (_req, res) => {
  const query = res.locals.query as z.infer<typeof publicQuerySchema>;
  const now = new Date();

  if (!(await getAdsEnabled())) {
    if (query.placement) {
      sendSuccess(res, []);
    } else {
      sendSuccess(res, {});
    }
    return;
  }

  const placements =
    query.placements && query.placements.length > 0
      ? query.placements
      : query.placement
        ? [query.placement]
        : undefined;

  const where: Prisma.AdvertisementWhereInput = {
    status: AdvertisementStatus.ACTIVE,
    AND: [
      { OR: [{ startDate: null }, { startDate: { lte: now } }] },
      { OR: [{ endDate: null }, { endDate: { gte: now } }] },
      ...(placements ? [{ placement: { in: placements } }] : []),
    ],
  };

  const rows = await prisma.advertisement.findMany({
    where,
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
  });

  const byPlacement = new Map<AdvertisementPlacement, PublicAdvertisement[]>();
  for (const row of rows) {
    const mapped = mapPublicAdvertisement(row);
    if (!mapped) continue;
    const bucket = byPlacement.get(row.placement) ?? [];
    bucket.push(mapped);
    byPlacement.set(row.placement, bucket);
  }

  if (query.placement && !query.placements) {
    sendSuccess(res, dedupeAdjacent(byPlacement.get(query.placement) ?? []));
    return;
  }

  const result: Partial<Record<AdvertisementPlacement, PublicAdvertisement[]>> = {};
  for (const placement of placements ?? PLACEMENTS) {
    const ads = byPlacement.get(placement);
    if (ads && ads.length > 0) result[placement] = dedupeAdjacent(ads);
  }
  sendSuccess(res, result);
});

// GET /api/advertisements/admin — admin list with search, filters, pagination
router.get(
  "/admin",
  authenticate,
  requireRole(...ADMIN_ROLES),
  validateQuery(listQuerySchema),
  async (_req, res) => {
    const query = res.locals.query as z.infer<typeof listQuerySchema>;
    const { page, limit, skip, take } = getPagination(query, { page: 1, limit: 10 });
    const now = new Date();

    const where: Prisma.AdvertisementWhereInput = {};
    const and: Prisma.AdvertisementWhereInput[] = [];

    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: "insensitive" } },
        { advertiserName: { contains: query.q, mode: "insensitive" } },
        { title: { contains: query.q, mode: "insensitive" } },
        { description: { contains: query.q, mode: "insensitive" } },
      ];
    }
    if (query.placement) where.placement = query.placement;

    if (query.status === "INACTIVE") {
      where.status = AdvertisementStatus.INACTIVE;
    } else if (query.status === "ACTIVE") {
      and.push(
        { status: { in: [AdvertisementStatus.ACTIVE, AdvertisementStatus.SCHEDULED] } },
        { OR: [{ startDate: null }, { startDate: { lte: now } }] },
        { OR: [{ endDate: null }, { endDate: { gte: now } }] }
      );
    } else if (query.status === "SCHEDULED") {
      and.push(
        { status: { in: [AdvertisementStatus.ACTIVE, AdvertisementStatus.SCHEDULED] } },
        { startDate: { gt: now } },
        { OR: [{ endDate: null }, { endDate: { gte: now } }] }
      );
    } else if (query.status === "EXPIRED") {
      and.push(
        { status: { not: AdvertisementStatus.INACTIVE } },
        { OR: [{ status: AdvertisementStatus.EXPIRED }, { endDate: { lt: now } }] }
      );
    }
    if (and.length > 0) where.AND = and;

    const [total, rows] = await Promise.all([
      prisma.advertisement.count({ where }),
      prisma.advertisement.findMany({
        where,
        orderBy: [
          { placement: "asc" },
          { displayOrder: "asc" },
          { createdAt: "desc" },
        ],
        skip,
        take,
      }),
    ]);

    sendSuccess(res, rows.map(mapAdminAdvertisement), paginationMeta(total, page, limit));
  }
);

// GET /api/advertisements/admin/:id — admin single fetch
router.get("/admin/:id", authenticate, requireRole(...ADMIN_ROLES), async (req, res) => {
  const id = String(req.params.id);
  ensureId(id);
  const ad = await prisma.advertisement.findUnique({ where: { id } });
  if (!ad) throw notFound("Advertisement");
  sendSuccess(res, mapAdminAdvertisement(ad));
});

// POST /api/advertisements — create
router.post(
  "/",
  authenticate,
  requireRole(...ADMIN_ROLES),
  validateBody(createAdvertisementSchema),
  async (req, res) => {
    const input = req.body as z.infer<typeof createAdvertisementSchema>;
    const data = prepareAdvertisementData(input);
    const ad = await prisma.advertisement.create({
      data: data as Prisma.AdvertisementUncheckedCreateInput,
    });

    await writeAudit({
      req,
      action: "ADVERTISEMENT_CREATE",
      entityType: "Advertisement",
      entityId: ad.id,
      newData: {
        name: ad.name,
        advertiserName: ad.advertiserName,
        placement: ad.placement,
        adType: ad.adType,
        status: ad.status,
      },
    });
    sendSuccess(res, mapAdminAdvertisement(ad), undefined, 201);
  }
);

// PATCH /api/advertisements/:id — update
router.patch(
  "/:id",
  authenticate,
  requireRole(...ADMIN_ROLES),
  validateBody(updateAdvertisementSchema),
  async (req, res) => {
    const id = String(req.params.id);
    ensureId(id);
    const existing = await prisma.advertisement.findUnique({ where: { id } });
    if (!existing) throw notFound("Advertisement");

    const input = req.body as z.infer<typeof updateAdvertisementSchema>;
    const data = prepareAdvertisementData(input, existing);
    const ad = await prisma.advertisement.update({
      where: { id },
      data: data as Prisma.AdvertisementUncheckedUpdateInput,
    });

    await writeAudit({
      req,
      action: "ADVERTISEMENT_UPDATE",
      entityType: "Advertisement",
      entityId: ad.id,
      oldData: {
        name: existing.name,
        advertiserName: existing.advertiserName,
        placement: existing.placement,
        adType: existing.adType,
        status: existing.status,
        displayOrder: existing.displayOrder,
      },
      newData: {
        name: ad.name,
        advertiserName: ad.advertiserName,
        placement: ad.placement,
        adType: ad.adType,
        status: ad.status,
        displayOrder: ad.displayOrder,
      },
    });
    sendSuccess(res, mapAdminAdvertisement(ad));
  }
);

// PATCH /api/advertisements/:id/status — activate / deactivate
router.patch(
  "/:id/status",
  authenticate,
  requireRole(...ADMIN_ROLES),
  validateBody(statusToggleSchema),
  async (req, res) => {
    const id = String(req.params.id);
    ensureId(id);
    const existing = await prisma.advertisement.findUnique({ where: { id } });
    if (!existing) throw notFound("Advertisement");

    const { status } = req.body as z.infer<typeof statusToggleSchema>;
    const ad = await prisma.advertisement.update({
      where: { id },
      data: { status },
    });

    await writeAudit({
      req,
      action: status === "ACTIVE" ? "ADVERTISEMENT_ACTIVATE" : "ADVERTISEMENT_DEACTIVATE",
      entityType: "Advertisement",
      entityId: ad.id,
      oldData: { status: existing.status },
      newData: { status: ad.status },
    });
    sendSuccess(res, mapAdminAdvertisement(ad));
  }
);

// DELETE /api/advertisements/:id
router.delete("/:id", authenticate, requireRole(...ADMIN_ROLES), async (req, res) => {
  const id = String(req.params.id);
  ensureId(id);
  const existing = await prisma.advertisement.findUnique({ where: { id } });
  if (!existing) throw notFound("Advertisement");

  await prisma.advertisement.delete({ where: { id } });
  await writeAudit({
    req,
    action: "ADVERTISEMENT_DELETE",
    entityType: "Advertisement",
    entityId: existing.id,
    oldData: {
      name: existing.name,
      advertiserName: existing.advertiserName,
      placement: existing.placement,
      adType: existing.adType,
      status: existing.status,
    },
  });
  sendSuccess(res, { message: "Advertisement deleted", id });
});

export default router;
