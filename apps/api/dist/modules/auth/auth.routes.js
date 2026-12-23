"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const zod_1 = require("zod");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const rateLimit_1 = require("../../middlewares/rateLimit");
const validate_1 = require("../../middlewares/validate");
const errors_1 = require("../../utils/errors");
const http_1 = require("../../utils/http");
const audit_1 = require("../../utils/audit");
const sanitize_1 = require("../../utils/sanitize");
const env_1 = require("../../config/env");
const router = (0, express_1.Router)();
const registerSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(80),
    username: zod_1.z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9_]{3,30}$/, "Username must be 3-30 chars: letters, numbers, underscore"),
    email: zod_1.z.string().trim().toLowerCase().email().max(120),
    password: zod_1.z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(72)
        .regex(/[a-z]/, "Password must include a lowercase letter")
        .regex(/[A-Z]/, "Password must include an uppercase letter")
        .regex(/[0-9]/, "Password must include a number"),
});
const loginSchema = zod_1.z
    .object({
    identifier: zod_1.z.string().trim().min(1).max(120).optional(),
    email: zod_1.z.string().trim().min(1).max(120).optional(),
    password: zod_1.z.string().min(1).max(200),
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
};
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
// GET /api/auth/csrf — ensures a readable CSRF cookie exists and returns its value
router.get("/csrf", (req, res) => {
    (0, http_1.sendSuccess)(res, { csrfToken: res.locals.csrfToken });
});
// POST /api/auth/register
router.post("/register", rateLimit_1.registerLimiter, (0, validate_1.validateBody)(registerSchema), async (req, res) => {
    const { name, username, email, password } = req.body;
    const existing = await prisma_1.prisma.user.findFirst({
        where: { OR: [{ email }, { username }] },
        select: { email: true, username: true },
    });
    if (existing) {
        throw (0, errors_1.conflict)(existing.email === email ? "An account with this email already exists" : "This username is already taken");
    }
    const passwordHash = await bcryptjs_1.default.hash(password, 12);
    const user = await prisma_1.prisma.user.create({
        data: {
            name: (0, sanitize_1.plainText)(name),
            username,
            email,
            passwordHash,
            role: "READER",
        },
        select: publicUserSelect,
    });
    const token = (0, auth_1.signAuthToken)({ id: user.id, role: user.role });
    (0, auth_1.setAuthCookie)(res, token);
    await (0, audit_1.writeAudit)({ req, userId: user.id, action: "AUTH_REGISTER", entityType: "User", entityId: user.id });
    (0, http_1.sendSuccess)(res, { user }, undefined, 201);
});
// POST /api/auth/login
router.post("/login", rateLimit_1.loginLimiter, (0, validate_1.validateBody)(loginSchema), async (req, res) => {
    const { password } = req.body;
    const rawIdentifier = (req.body.identifier ||
        req.body.email ||
        "").trim();
    const identifier = rawIdentifier.toLowerCase();
    const user = await prisma_1.prisma.user.findFirst({
        where: {
            OR: [{ email: identifier }, { username: identifier }],
        },
    });
    if (!user) {
        // constant-ish timing to reduce user enumeration
        await bcryptjs_1.default.compare(password, "$2a$12$C6UzMDM.H6dfI/f/IKcEe.5V5Q5l5F5h5x5x5x5x5x5x5x5x5x5x5");
        throw (0, errors_1.unauthorized)("Invalid email/username or password");
    }
    if (!user.isActive) {
        throw new errors_1.AppError(403, "This account has been deactivated. Contact an administrator.", "ACCOUNT_DISABLED");
    }
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
        const minutes = Math.max(1, Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000));
        throw new errors_1.AppError(423, `Account temporarily locked. Try again in ${minutes} minute(s).`, "ACCOUNT_LOCKED");
    }
    const valid = await bcryptjs_1.default.compare(password, user.passwordHash);
    if (!valid) {
        const attempts = user.failedLoginAttempts + 1;
        const shouldLock = attempts >= MAX_FAILED_ATTEMPTS;
        await prisma_1.prisma.user.update({
            where: { id: user.id },
            data: {
                failedLoginAttempts: shouldLock ? 0 : attempts,
                lockedUntil: shouldLock ? new Date(Date.now() + LOCK_MINUTES * 60000) : user.lockedUntil,
            },
        });
        throw (0, errors_1.unauthorized)("Invalid email/username or password");
    }
    const updated = await prisma_1.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
        select: publicUserSelect,
    });
    const token = (0, auth_1.signAuthToken)({ id: updated.id, role: updated.role });
    (0, auth_1.setAuthCookie)(res, token);
    await (0, audit_1.writeAudit)({ req, userId: updated.id, action: "AUTH_LOGIN", entityType: "User", entityId: updated.id });
    (0, http_1.sendSuccess)(res, { user: updated });
});
// POST /api/auth/logout
router.post("/logout", (req, res) => {
    (0, auth_1.clearAuthCookie)(res);
    if (req.user) {
        void (0, audit_1.writeAudit)({ req, action: "AUTH_LOGOUT", entityType: "User", entityId: req.user.id });
    }
    (0, http_1.sendSuccess)(res, { message: "Logged out" });
});
// GET /api/auth/me
router.get("/me", auth_1.authenticate, async (req, res) => {
    const user = await prisma_1.prisma.user.findUnique({
        where: { id: req.user.id },
        select: publicUserSelect,
    });
    if (!user)
        throw (0, errors_1.unauthorized)();
    (0, http_1.sendSuccess)(res, { user });
});
// POST /api/auth/forgot-password — generic response, no account enumeration.
router.post("/forgot-password", (0, validate_1.validateBody)(zod_1.z.object({ email: zod_1.z.string().trim().toLowerCase().email() })), async (req, res) => {
    const { email } = req.body;
    const user = await prisma_1.prisma.user.findUnique({ where: { email } });
    if (user) {
        await (0, audit_1.writeAudit)({ req, userId: user.id, action: "PASSWORD_RESET_REQUESTED", entityType: "User", entityId: user.id });
    }
    (0, http_1.sendSuccess)(res, {
        message: "If an account exists for that email, password reset instructions have been prepared. Contact an administrator to complete the reset.",
    });
});
// GET /api/auth/cookies — internal helper kept out of prod docs
router.get("/cookies", (req, res) => {
    (0, http_1.sendSuccess)(res, { hasAuthCookie: Boolean(req.cookies?.[env_1.cookieNames.auth]) });
});
exports.default = router;
//# sourceMappingURL=auth.routes.js.map