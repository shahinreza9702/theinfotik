"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const http_1 = require("../../utils/http");
const router = (0, express_1.Router)();
// GET /api/audit-logs — ADMIN / SUPER_ADMIN only
router.get("/", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES), async (req, res) => {
    const { page, limit, skip, take } = (0, http_1.getPagination)(req.query, {
        page: 1,
        limit: 25,
    });
    const q = req.query;
    const where = {};
    if (q.entityType)
        where.entityType = q.entityType;
    if (q.action)
        where.action = { contains: q.action, mode: "insensitive" };
    if (q.userId)
        where.userId = q.userId;
    if (q.entityId)
        where.entityId = q.entityId;
    const [total, logs] = await Promise.all([
        prisma_1.prisma.auditLog.count({ where }),
        prisma_1.prisma.auditLog.findMany({
            where,
            orderBy: { createdAt: "desc" },
            skip,
            take,
            include: { user: { select: { id: true, name: true, username: true, role: true } } },
        }),
    ]);
    (0, http_1.sendSuccess)(res, logs, (0, http_1.paginationMeta)(total, page, limit));
});
exports.default = router;
//# sourceMappingURL=audit-log.routes.js.map