import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import { ADMIN_ROLES, authenticate, requireRole } from "../../middlewares/auth";
import { newsletterLimiter } from "../../middlewares/rateLimit";
import { validateBody } from "../../middlewares/validate";
import { notFound } from "../../utils/errors";
import { getPagination, paginationMeta, sendSuccess } from "../../utils/http";

const router = Router();

// POST /api/newsletter/subscribe — public
router.post("/subscribe", newsletterLimiter, validateBody(z.object({ email: z.string().trim().toLowerCase().email().max(120) })), async (req, res) => {
  const { email } = req.body as { email: string };
  await prisma.newsletterSubscriber.upsert({
    where: { email },
    create: { email },
    update: { isActive: true },
  });
  sendSuccess(res, { message: "You are subscribed to TheInfotik updates." }, undefined, 201);
});

// GET /api/newsletter/subscribers — admin
router.get("/subscribers", authenticate, requireRole(...ADMIN_ROLES), async (req, res) => {
  const { page, limit, skip, take } = getPagination(req.query as Record<string, unknown>, {
    page: 1,
    limit: 25,
  });
  const [total, subscribers] = await Promise.all([
    prisma.newsletterSubscriber.count(),
    prisma.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" }, skip, take }),
  ]);
  sendSuccess(res, subscribers, paginationMeta(total, page, limit));
});

// DELETE /api/newsletter/subscribers/:id — admin
router.delete("/subscribers/:id", authenticate, requireRole(...ADMIN_ROLES), async (req, res) => {
  const existing = await prisma.newsletterSubscriber.findUnique({ where: { id: String(req.params.id) } });
  if (!existing) throw notFound("Subscriber");
  await prisma.newsletterSubscriber.delete({ where: { id: existing.id } });
  sendSuccess(res, { message: "Subscriber removed", id: existing.id });
});

export default router;
