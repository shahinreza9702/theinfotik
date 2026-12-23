"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const errors_1 = require("../../utils/errors");
const http_1 = require("../../utils/http");
const router = (0, express_1.Router)();
// GET /api/notifications — own notifications + unread count
router.get("/", auth_1.authenticate, async (req, res) => {
    const [notifications, unreadCount] = await Promise.all([
        prisma_1.prisma.notification.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: "desc" },
            take: 50,
        }),
        prisma_1.prisma.notification.count({ where: { userId: req.user.id, isRead: false } }),
    ]);
    (0, http_1.sendSuccess)(res, { notifications, unreadCount });
});
// PATCH /api/notifications/:id/read
router.patch("/:id/read", auth_1.authenticate, async (req, res) => {
    const existing = await prisma_1.prisma.notification.findUnique({ where: { id: String(req.params.id) } });
    if (!existing)
        throw (0, errors_1.notFound)("Notification");
    if (existing.userId !== req.user.id)
        throw (0, errors_1.forbidden)();
    const notification = await prisma_1.prisma.notification.update({
        where: { id: existing.id },
        data: { isRead: true },
    });
    (0, http_1.sendSuccess)(res, notification);
});
// POST /api/notifications/read-all
router.post("/read-all", auth_1.authenticate, async (req, res) => {
    const result = await prisma_1.prisma.notification.updateMany({
        where: { userId: req.user.id, isRead: false },
        data: { isRead: true },
    });
    (0, http_1.sendSuccess)(res, { updated: result.count });
});
exports.default = router;
//# sourceMappingURL=notification.routes.js.map