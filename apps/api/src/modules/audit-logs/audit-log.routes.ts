import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../../database/prisma";
import { ADMIN_ROLES, authenticate, requireRole } from "../../middlewares/auth";
import { getPagination, paginationMeta, sendSuccess } from "../../utils/http";

const router = Router();

// GET /api/audit-logs — ADMIN / SUPER_ADMIN only
router.get("/", authenticate, requireRole(...ADMIN_ROLES), async (req, res) => {
  const { page, limit, skip, take } = getPagination(req.query as Record<string, unknown>, {
    page: 1,
    limit: 25,
  });
  const q = req.query as Record<string, string | undefined>;
  const where: Prisma.AuditLogWhereInput = {};
  if (q.entityType) where.entityType = q.entityType;
  if (q.action) where.action = { contains: q.action, mode: "insensitive" };
  if (q.userId) where.userId = q.userId;
  if (q.entityId) where.entityId = q.entityId;
  if (q.q) {
    where.OR = [
      { action: { contains: q.q, mode: "insensitive" } },
      { entityType: { contains: q.q, mode: "insensitive" } },
    ];
  }

  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: { user: { select: { id: true, name: true, username: true, role: true } } },
    }),
  ]);

  sendSuccess(res, logs, paginationMeta(total, page, limit));
});

export default router;
