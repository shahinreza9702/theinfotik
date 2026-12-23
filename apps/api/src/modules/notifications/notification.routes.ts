import { Router } from "express";
import { prisma } from "../../database/prisma";
import { authenticate } from "../../middlewares/auth";
import { forbidden, notFound } from "../../utils/errors";
import { sendSuccess } from "../../utils/http";

const router = Router();

// GET /api/notifications — own notifications + unread count
router.get("/", authenticate, async (req, res) => {
  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.notification.count({ where: { userId: req.user!.id, isRead: false } }),
  ]);
  sendSuccess(res, { notifications, unreadCount });
});

// PATCH /api/notifications/:id/read
router.patch("/:id/read", authenticate, async (req, res) => {
  const existing = await prisma.notification.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) throw notFound("Notification");
  if (existing.userId !== req.user!.id) throw forbidden();
  const notification = await prisma.notification.update({
    where: { id: existing.id },
    data: { isRead: true },
  });
  sendSuccess(res, notification);
});

// POST /api/notifications/read-all
router.post("/read-all", authenticate, async (req, res) => {
  const result = await prisma.notification.updateMany({
    where: { userId: req.user!.id, isRead: false },
    data: { isRead: true },
  });
  sendSuccess(res, { updated: result.count });
});

export default router;
