"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const rateLimit_1 = require("../../middlewares/rateLimit");
const validate_1 = require("../../middlewares/validate");
const errors_1 = require("../../utils/errors");
const http_1 = require("../../utils/http");
const router = (0, express_1.Router)();
// POST /api/newsletter/subscribe — public
router.post("/subscribe", rateLimit_1.newsletterLimiter, (0, validate_1.validateBody)(zod_1.z.object({ email: zod_1.z.string().trim().toLowerCase().email().max(120) })), async (req, res) => {
    const { email } = req.body;
    await prisma_1.prisma.newsletterSubscriber.upsert({
        where: { email },
        create: { email },
        update: { isActive: true },
    });
    (0, http_1.sendSuccess)(res, { message: "You are subscribed to TheInfotik updates." }, undefined, 201);
});
// GET /api/newsletter/subscribers — admin
router.get("/subscribers", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES), async (req, res) => {
    const { page, limit, skip, take } = (0, http_1.getPagination)(req.query, {
        page: 1,
        limit: 25,
    });
    const [total, subscribers] = await Promise.all([
        prisma_1.prisma.newsletterSubscriber.count(),
        prisma_1.prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" }, skip, take }),
    ]);
    (0, http_1.sendSuccess)(res, subscribers, (0, http_1.paginationMeta)(total, page, limit));
});
// DELETE /api/newsletter/subscribers/:id — admin
router.delete("/subscribers/:id", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES), async (req, res) => {
    const existing = await prisma_1.prisma.newsletterSubscriber.findUnique({ where: { id: String(req.params.id) } });
    if (!existing)
        throw (0, errors_1.notFound)("Subscriber");
    await prisma_1.prisma.newsletterSubscriber.delete({ where: { id: existing.id } });
    (0, http_1.sendSuccess)(res, { message: "Subscriber removed", id: existing.id });
});
exports.default = router;
//# sourceMappingURL=newsletter.routes.js.map