import { Router } from "express";
import { SettingType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import { ADMIN_ROLES, authenticate, requireRole } from "../../middlewares/auth";
import { validateBody } from "../../middlewares/validate";
import { writeAudit } from "../../utils/audit";
import { notFound } from "../../utils/errors";
import { sendSuccess } from "../../utils/http";

const router = Router();

const PUBLIC_SETTING_KEYS = [
  "site_title",
  "site_tagline",
  "site_description",
  "site_keywords",
  "newsletter_title",
  "newsletter_description",
  "contact_email",
  "contact_phone",
  "contact_address",
  "ads_enabled",
  "footer_text",
];

// GET /api/settings/public — safe settings for the public site
router.get("/public", async (_req, res) => {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: PUBLIC_SETTING_KEYS } } });
  const settings: Record<string, string> = {};
  for (const row of rows) settings[row.key] = row.value;
  sendSuccess(res, settings);
});

// GET /api/settings — admin only
router.get("/", authenticate, requireRole(...ADMIN_ROLES), async (_req, res) => {
  const settings = await prisma.siteSetting.findMany({
    orderBy: { key: "asc" },
    include: { editor: { select: { id: true, name: true, username: true } } },
  });
  sendSuccess(res, settings);
});

// PATCH /api/settings — bulk upsert
router.patch(
  "/",
  authenticate,
  requireRole(...ADMIN_ROLES),
  validateBody(
    z.object({
      settings: z
        .array(
          z.object({
            key: z.string().trim().min(2).max(80).regex(/^[a-z0-9_.-]+$/, "Invalid setting key"),
            value: z.string().max(5000),
            type: z.nativeEnum(SettingType).optional(),
          })
        )
        .min(1)
        .max(100),
    })
  ),
  async (req, res) => {
    const { settings } = req.body as {
      settings: { key: string; value: string; type?: SettingType }[];
    };

    const before = await prisma.siteSetting.findMany({
      where: { key: { in: settings.map((s) => s.key) } },
    });
    const updated = await prisma.$transaction(
      settings.map((setting) =>
        prisma.siteSetting.upsert({
          where: { key: setting.key },
          create: {
            key: setting.key,
            value: setting.value,
            type: setting.type ?? SettingType.STRING,
            updatedBy: req.user!.id,
          },
          update: {
            value: setting.value,
            ...(setting.type ? { type: setting.type } : {}),
            updatedBy: req.user!.id,
          },
        })
      )
    );

    await writeAudit({
      req,
      action: "SETTINGS_UPDATE",
      entityType: "SiteSetting",
      entityId: "bulk",
      oldData: before.map((s) => ({ key: s.key, value: s.value })),
      newData: settings.map((s) => ({ key: s.key, value: s.value })),
    });
    sendSuccess(res, updated);
  }
);

// DELETE /api/settings/:key — remove a setting (admins)
router.delete("/:key", authenticate, requireRole(...ADMIN_ROLES), async (req, res) => {
  const key = String(req.params.key).trim();
  const existing = await prisma.siteSetting.findUnique({ where: { key } });
  if (!existing) throw notFound("Setting");
  await prisma.siteSetting.delete({ where: { key } });
  await writeAudit({
    req,
    action: "SETTINGS_DELETE",
    entityType: "SiteSetting",
    entityId: existing.id,
    oldData: { key: existing.key, value: existing.value, type: existing.type },
  });
  sendSuccess(res, { message: "Setting deleted", key });
});

export default router;
