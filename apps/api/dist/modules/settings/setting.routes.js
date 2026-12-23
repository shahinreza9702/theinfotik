"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const validate_1 = require("../../middlewares/validate");
const audit_1 = require("../../utils/audit");
const http_1 = require("../../utils/http");
const router = (0, express_1.Router)();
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
    const rows = await prisma_1.prisma.siteSetting.findMany({ where: { key: { in: PUBLIC_SETTING_KEYS } } });
    const settings = {};
    for (const row of rows)
        settings[row.key] = row.value;
    (0, http_1.sendSuccess)(res, settings);
});
// GET /api/settings — admin only
router.get("/", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES), async (_req, res) => {
    const settings = await prisma_1.prisma.siteSetting.findMany({
        orderBy: { key: "asc" },
        include: { editor: { select: { id: true, name: true, username: true } } },
    });
    (0, http_1.sendSuccess)(res, settings);
});
// PATCH /api/settings — bulk upsert
router.patch("/", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES), (0, validate_1.validateBody)(zod_1.z.object({
    settings: zod_1.z
        .array(zod_1.z.object({
        key: zod_1.z.string().trim().min(2).max(80).regex(/^[a-z0-9_.-]+$/, "Invalid setting key"),
        value: zod_1.z.string().max(5000),
        type: zod_1.z.nativeEnum(client_1.SettingType).optional(),
    }))
        .min(1)
        .max(100),
})), async (req, res) => {
    const { settings } = req.body;
    const before = await prisma_1.prisma.siteSetting.findMany({
        where: { key: { in: settings.map((s) => s.key) } },
    });
    const updated = await prisma_1.prisma.$transaction(settings.map((setting) => prisma_1.prisma.siteSetting.upsert({
        where: { key: setting.key },
        create: {
            key: setting.key,
            value: setting.value,
            type: setting.type ?? client_1.SettingType.STRING,
            updatedBy: req.user.id,
        },
        update: {
            value: setting.value,
            ...(setting.type ? { type: setting.type } : {}),
            updatedBy: req.user.id,
        },
    })));
    await (0, audit_1.writeAudit)({
        req,
        action: "SETTINGS_UPDATE",
        entityType: "SiteSetting",
        entityId: "bulk",
        oldData: before.map((s) => ({ key: s.key, value: s.value })),
        newData: settings.map((s) => ({ key: s.key, value: s.value })),
    });
    (0, http_1.sendSuccess)(res, updated);
});
exports.default = router;
//# sourceMappingURL=setting.routes.js.map