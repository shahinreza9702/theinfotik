import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../../database/prisma";
import { authenticate, clearAuthCookie, setAuthCookie, signAuthToken } from "../../middlewares/auth";
import { loginLimiter, registerLimiter } from "../../middlewares/rateLimit";
import { validateBody } from "../../middlewares/validate";
import { AppError, conflict, unauthorized } from "../../utils/errors";
import { sendSuccess } from "../../utils/http";
import { writeAudit } from "../../utils/audit";
import { plainText } from "../../utils/sanitize";
import { cookieNames } from "../../config/env";

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,30}$/, "Username must be 3-30 chars: letters, numbers, underscore"),
  email: z.string().trim().toLowerCase().email().max(120),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72)
    .regex(/[a-z]/, "Password must include a lowercase letter")
    .regex(/[A-Z]/, "Password must include an uppercase letter")
    .regex(/[0-9]/, "Password must include a number"),
});

const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).max(120).optional(),
    email: z.string().trim().min(1).max(120).optional(),
    password: z.string().min(1).max(200),
  })
  .refine((data) => Boolean(data.identifier || data.email), {
    message: "Email/username is required",
    path: ["identifier"],
  });

const publicUserSelect = {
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

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

// GET /api/auth/csrf — ensures a readable CSRF cookie exists and returns its value
router.get("/csrf", (req, res) => {
  sendSuccess(res, { csrfToken: res.locals.csrfToken });
});

// POST /api/auth/register
router.post("/register", registerLimiter, validateBody(registerSchema), async (req, res) => {
  const { name, username, email, password } = req.body as z.infer<typeof registerSchema>;

  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { username }] },
    select: { email: true, username: true },
  });
  if (existing) {
    throw conflict(
      existing.email === email ? "An account with this email already exists" : "This username is already taken"
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: {
      name: plainText(name),
      username,
      email,
      passwordHash,
      role: "READER",
    },
    select: publicUserSelect,
  });

  const token = signAuthToken({ id: user.id, role: user.role });
  setAuthCookie(res, token);
  await writeAudit({ req, userId: user.id, action: "AUTH_REGISTER", entityType: "User", entityId: user.id });

  sendSuccess(res, { user }, undefined, 201);
});

// POST /api/auth/login
router.post("/login", loginLimiter, validateBody(loginSchema), async (req, res) => {
  const { password } = req.body as z.infer<typeof loginSchema>;
  const rawIdentifier = ((req.body as { identifier?: string; email?: string }).identifier ||
    (req.body as { email?: string }).email ||
    "").trim();
  const identifier = rawIdentifier.toLowerCase();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: identifier }, { username: identifier }],
    },
  });

  if (!user) {
    // constant-ish timing to reduce user enumeration
    await bcrypt.compare(password, "$2a$12$C6UzMDM.H6dfI/f/IKcEe.5V5Q5l5F5h5x5x5x5x5x5x5x5x5x5x5");
    throw unauthorized("Invalid email/username or password");
  }

  if (!user.isActive) {
    throw new AppError(403, "This account has been deactivated. Contact an administrator.", "ACCOUNT_DISABLED");
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    const minutes = Math.max(1, Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000));
    throw new AppError(423, `Account temporarily locked. Try again in ${minutes} minute(s).`, "ACCOUNT_LOCKED");
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const attempts = user.failedLoginAttempts + 1;
    const shouldLock = attempts >= MAX_FAILED_ATTEMPTS;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: shouldLock ? 0 : attempts,
        lockedUntil: shouldLock ? new Date(Date.now() + LOCK_MINUTES * 60000) : user.lockedUntil,
      },
    });
    throw unauthorized("Invalid email/username or password");
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    select: publicUserSelect,
  });

  const token = signAuthToken({ id: updated.id, role: updated.role });
  setAuthCookie(res, token);
  await writeAudit({ req, userId: updated.id, action: "AUTH_LOGIN", entityType: "User", entityId: updated.id });

  sendSuccess(res, { user: updated });
});

// POST /api/auth/logout
router.post("/logout", (req, res) => {
  clearAuthCookie(res);
  if (req.user) {
    void writeAudit({ req, action: "AUTH_LOGOUT", entityType: "User", entityId: req.user.id });
  }
  sendSuccess(res, { message: "Logged out" });
});

// GET /api/auth/me
router.get("/me", authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: publicUserSelect,
  });
  if (!user) throw unauthorized();
  sendSuccess(res, { user });
});

// POST /api/auth/forgot-password — generic response, no account enumeration.
router.post("/forgot-password", validateBody(z.object({ email: z.string().trim().toLowerCase().email() })), async (req, res) => {
  const { email } = req.body as { email: string };
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    await writeAudit({ req, userId: user.id, action: "PASSWORD_RESET_REQUESTED", entityType: "User", entityId: user.id });
  }
  sendSuccess(res, {
    message: "If an account exists for that email, password reset instructions have been prepared. Contact an administrator to complete the reset.",
  });
});

// GET /api/auth/cookies — internal helper kept out of prod docs
router.get("/cookies", (req, res) => {
  sendSuccess(res, { hasAuthCookie: Boolean(req.cookies?.[cookieNames.auth]) });
});

export default router;
