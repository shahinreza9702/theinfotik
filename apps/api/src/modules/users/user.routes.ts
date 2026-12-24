import { Router } from "express";
import { Prisma, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import { ADMIN_ROLES, authenticate, requireRole } from "../../middlewares/auth";
import { validateBody } from "../../middlewares/validate";
import { writeAudit } from "../../utils/audit";
import { AppError, conflict, forbidden, notFound } from "../../utils/errors";
import { getPagination, paginationMeta, sendSuccess } from "../../utils/http";
import { plainText } from "../../utils/sanitize";

const router = Router();

const userSelect = {
  id: true,
  name: true,
  username: true,
  email: true,
  avatarUrl: true,
  bio: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

const strongPassword = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters")
  .regex(/[a-z]/, "Password must include a lowercase letter")
  .regex(/[A-Z]/, "Password must include an uppercase letter")
  .regex(/[0-9]/, "Password must include a number");

const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,30}$/, "Username must be 3-30 chars: letters, numbers, underscore")
      .optional(),
    bio: z.string().trim().max(500).nullable().optional(),
    avatarUrl: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? null : value),
      z.string().url().max(500).nullable().optional()
    ),
  })
  .strict();

const adminUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,30}$/, "Username must be 3-30 chars: letters, numbers, underscore")
      .optional(),
    email: z.string().trim().toLowerCase().email().max(120).optional(),
    bio: z.string().trim().max(500).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

async function assertSuperAdminRemains(existing: { id: string; role: Role; isActive: boolean }, next: { role?: Role; isActive?: boolean }) {
  const nextRole = next.role ?? existing.role;
  const nextActive = next.isActive ?? existing.isActive;
  if (existing.role !== Role.SUPER_ADMIN || !existing.isActive) return;
  if (nextRole === Role.SUPER_ADMIN && nextActive) return;
  const otherActiveSupers = await prisma.user.count({
    where: { role: Role.SUPER_ADMIN, isActive: true, id: { not: existing.id } },
  });
  if (otherActiveSupers === 0) {
    throw conflict("At least one active SUPER_ADMIN account is required");
  }
}

// PATCH /api/users/me — own profile
router.patch("/me", authenticate, validateBody(profileUpdateSchema), async (req, res) => {
  const input = req.body as z.infer<typeof profileUpdateSchema>;
  if (input.username) {
    const taken = await prisma.user.findFirst({
      where: { username: input.username, id: { not: req.user!.id } },
      select: { id: true },
    });
    if (taken) throw conflict("This username is already taken");
  }
  const data: Prisma.UserUpdateInput = {};
  if (input.name !== undefined) data.name = plainText(input.name);
  if (input.username !== undefined) data.username = input.username;
  if (input.bio !== undefined) data.bio = input.bio ? plainText(input.bio) : null;
  if (input.avatarUrl !== undefined) data.avatarUrl = input.avatarUrl;

  const user = await prisma.user.update({ where: { id: req.user!.id }, data, select: userSelect });
  await writeAudit({
    req,
    action: "USER_PROFILE_UPDATE",
    entityType: "User",
    entityId: user.id,
    newData: { name: user.name, username: user.username, bio: user.bio, avatarUrl: user.avatarUrl },
  });
  sendSuccess(res, { user });
});

// PATCH /api/users/me/password
router.patch(
  "/me/password",
  authenticate,
  validateBody(
    z.object({
      currentPassword: z.string().min(1).max(200),
      newPassword: strongPassword,
    })
  ),
  async (req, res) => {
    const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) throw notFound("User");
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) throw new AppError(400, "Current password is incorrect", "INVALID_PASSWORD");
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    await writeAudit({ req, action: "USER_PASSWORD_CHANGE", entityType: "User", entityId: user.id });
    sendSuccess(res, { message: "Password updated" });
  }
);

// GET /api/users — admin user management
router.get("/", authenticate, requireRole(...ADMIN_ROLES), async (req, res) => {
  const { page, limit, skip, take } = getPagination(req.query as Record<string, unknown>, { page: 1, limit: 20 });
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const roleParam = typeof req.query.role === "string" ? req.query.role.trim() : "";
  const activeParam = typeof req.query.isActive === "string" ? req.query.isActive.trim().toLowerCase() : "";

  if (roleParam && roleParam !== "ALL" && !Object.values(Role).includes(roleParam as Role)) {
    throw new AppError(422, "Invalid role filter", "VALIDATION_ERROR");
  }
  if (activeParam && !["true", "false"].includes(activeParam)) {
    throw new AppError(422, "Invalid active status filter", "VALIDATION_ERROR");
  }

  const where: Prisma.UserWhereInput = {
    ...(roleParam && roleParam !== "ALL" ? { role: roleParam as Role } : {}),
    ...(activeParam ? { isActive: activeParam === "true" } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { username: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({ where, skip, take, orderBy: { createdAt: "desc" }, select: userSelect }),
  ]);
  sendSuccess(res, users, paginationMeta(total, page, limit));
});

// GET /api/users/:id — admin user detail
router.get("/:id", authenticate, requireRole(...ADMIN_ROLES), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: String(req.params.id) }, select: userSelect });
  if (!user) throw notFound("User");
  sendSuccess(res, { user });
});

// PATCH /api/users/:id/role — only SUPER_ADMIN
router.patch(
  "/:id/role",
  authenticate,
  requireRole(Role.SUPER_ADMIN),
  validateBody(z.object({ role: z.nativeEnum(Role) })),
  async (req, res) => {
    const { role } = req.body as { role: Role };
    const existing = await prisma.user.findUnique({ where: { id: String(req.params.id) }, select: userSelect });
    if (!existing) throw notFound("User");
    if (existing.role === role) {
      sendSuccess(res, { user: existing });
      return;
    }
    await assertSuperAdminRemains(existing, { role });
    const user = await prisma.user.update({ where: { id: existing.id }, data: { role }, select: userSelect });
    await writeAudit({
      req,
      action: "USER_ROLE_UPDATE",
      entityType: "User",
      entityId: user.id,
      oldData: { role: existing.role },
      newData: { role: user.role },
    });
    sendSuccess(res, { user });
  }
);

// POST /api/users/:id/reset-password — admin sets a new password
router.post(
  "/:id/reset-password",
  authenticate,
  requireRole(...ADMIN_ROLES),
  validateBody(z.object({ newPassword: strongPassword }).strict()),
  async (req, res) => {
    const { newPassword } = req.body as { newPassword: string };
    const existing = await prisma.user.findUnique({ where: { id: String(req.params.id) }, select: userSelect });
    if (!existing) throw notFound("User");
    if (existing.role === Role.SUPER_ADMIN && req.user!.role !== Role.SUPER_ADMIN) {
      throw forbidden("Only a SUPER_ADMIN can reset a SUPER_ADMIN password");
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: existing.id },
      data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
    });
    await writeAudit({
      req,
      action: "USER_PASSWORD_RESET",
      entityType: "User",
      entityId: existing.id,
      oldData: { username: existing.username, role: existing.role },
      newData: { resetByAdmin: true },
    });
    sendSuccess(res, { message: "Password has been reset" });
  }
);

// PATCH /api/users/:id — admin account management (no role changes here)
router.patch("/:id", authenticate, requireRole(...ADMIN_ROLES), validateBody(adminUpdateSchema), async (req, res) => {
  const existing = await prisma.user.findUnique({ where: { id: String(req.params.id) }, select: userSelect });
  if (!existing) throw notFound("User");
  const input = req.body as z.infer<typeof adminUpdateSchema>;

  if (existing.id === req.user!.id && input.isActive === false) {
    throw forbidden("You cannot deactivate your own account");
  }
  if (input.isActive === false) {
    await assertSuperAdminRemains(existing, { isActive: false });
  }

  if (input.username && input.username !== existing.username) {
    const taken = await prisma.user.findUnique({ where: { username: input.username }, select: { id: true } });
    if (taken) throw conflict("This username is already taken");
  }
  if (input.email && input.email !== existing.email) {
    const taken = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
    if (taken) throw conflict("This email is already registered");
  }

  const data: Prisma.UserUpdateInput = {};
  if (input.name !== undefined) data.name = plainText(input.name);
  if (input.username !== undefined) data.username = input.username;
  if (input.email !== undefined) data.email = input.email;
  if (input.bio !== undefined) data.bio = input.bio ? plainText(input.bio) : null;
  if (input.isActive !== undefined) data.isActive = input.isActive;

  const user = await prisma.user.update({ where: { id: existing.id }, data, select: userSelect });
  await writeAudit({
    req,
    action: input.isActive !== undefined && input.isActive !== existing.isActive ? (input.isActive ? "USER_ACTIVATE" : "USER_DEACTIVATE") : "USER_UPDATE",
    entityType: "User",
    entityId: user.id,
    oldData: { name: existing.name, username: existing.username, email: existing.email, isActive: existing.isActive },
    newData: { name: user.name, username: user.username, email: user.email, isActive: user.isActive },
  });
  sendSuccess(res, { user });
});

export default router;
