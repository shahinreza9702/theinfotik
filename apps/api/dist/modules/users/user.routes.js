"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const zod_1 = require("zod");
const prisma_1 = require("../../database/prisma");
const auth_1 = require("../../middlewares/auth");
const validate_1 = require("../../middlewares/validate");
const audit_1 = require("../../utils/audit");
const errors_1 = require("../../utils/errors");
const http_1 = require("../../utils/http");
const sanitize_1 = require("../../utils/sanitize");
const router = (0, express_1.Router)();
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
};
const profileUpdateSchema = zod_1.z
    .object({
    name: zod_1.z.string().trim().min(2).max(80).optional(),
    username: zod_1.z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9_]{3,30}$/, "Username must be 3-30 chars: letters, numbers, underscore")
        .optional(),
    bio: zod_1.z.string().trim().max(500).nullable().optional(),
    avatarUrl: zod_1.z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? null : value), zod_1.z.string().url().max(500).nullable().optional()),
})
    .strict();
const adminUpdateSchema = zod_1.z
    .object({
    name: zod_1.z.string().trim().min(2).max(80).optional(),
    username: zod_1.z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9_]{3,30}$/)
        .optional(),
    email: zod_1.z.string().trim().toLowerCase().email().max(120).optional(),
    bio: zod_1.z.string().trim().max(500).nullable().optional(),
    isActive: zod_1.z.boolean().optional(),
})
    .strict();
// PATCH /api/users/me — own profile
router.patch("/me", auth_1.authenticate, (0, validate_1.validateBody)(profileUpdateSchema), async (req, res) => {
    const input = req.body;
    if (input.username) {
        const taken = await prisma_1.prisma.user.findFirst({
            where: { username: input.username, id: { not: req.user.id } },
            select: { id: true },
        });
        if (taken)
            throw (0, errors_1.conflict)("This username is already taken");
    }
    const data = {};
    if (input.name !== undefined)
        data.name = (0, sanitize_1.plainText)(input.name);
    if (input.username !== undefined)
        data.username = input.username;
    if (input.bio !== undefined)
        data.bio = input.bio ? (0, sanitize_1.plainText)(input.bio) : null;
    if (input.avatarUrl !== undefined)
        data.avatarUrl = input.avatarUrl;
    const user = await prisma_1.prisma.user.update({ where: { id: req.user.id }, data, select: userSelect });
    await (0, audit_1.writeAudit)({
        req,
        action: "USER_PROFILE_UPDATE",
        entityType: "User",
        entityId: user.id,
        newData: { name: user.name, username: user.username, bio: user.bio, avatarUrl: user.avatarUrl },
    });
    (0, http_1.sendSuccess)(res, { user });
});
// PATCH /api/users/me/password
router.patch("/me/password", auth_1.authenticate, (0, validate_1.validateBody)(zod_1.z.object({
    currentPassword: zod_1.z.string().min(1).max(200),
    newPassword: zod_1.z
        .string()
        .min(8)
        .max(72)
        .regex(/[a-z]/)
        .regex(/[A-Z]/)
        .regex(/[0-9]/),
})), async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const user = await prisma_1.prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user)
        throw (0, errors_1.notFound)("User");
    const ok = await bcryptjs_1.default.compare(currentPassword, user.passwordHash);
    if (!ok)
        throw new errors_1.AppError(400, "Current password is incorrect", "INVALID_PASSWORD");
    const passwordHash = await bcryptjs_1.default.hash(newPassword, 12);
    await prisma_1.prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    await (0, audit_1.writeAudit)({ req, action: "USER_PASSWORD_CHANGE", entityType: "User", entityId: user.id });
    (0, http_1.sendSuccess)(res, { message: "Password updated" });
});
// GET /api/users — admin user management
router.get("/", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES), async (req, res) => {
    const { page, limit, skip, take } = (0, http_1.getPagination)(req.query, { page: 1, limit: 20 });
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const roleParam = typeof req.query.role === "string" ? req.query.role : "";
    if (roleParam && !Object.values(client_1.Role).includes(roleParam)) {
        throw new errors_1.AppError(422, "Invalid role filter", "VALIDATION_ERROR");
    }
    const where = {
        ...(roleParam ? { role: roleParam } : {}),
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
        prisma_1.prisma.user.count({ where }),
        prisma_1.prisma.user.findMany({ where, skip, take, orderBy: { createdAt: "desc" }, select: userSelect }),
    ]);
    (0, http_1.sendSuccess)(res, users, (0, http_1.paginationMeta)(total, page, limit));
});
// PATCH /api/users/:id/role — only SUPER_ADMIN
router.patch("/:id/role", auth_1.authenticate, (0, auth_1.requireRole)(client_1.Role.SUPER_ADMIN), (0, validate_1.validateBody)(zod_1.z.object({ role: zod_1.z.nativeEnum(client_1.Role) })), async (req, res) => {
    const { role } = req.body;
    const existing = await prisma_1.prisma.user.findUnique({ where: { id: String(req.params.id) }, select: userSelect });
    if (!existing)
        throw (0, errors_1.notFound)("User");
    if (existing.role === role) {
        (0, http_1.sendSuccess)(res, { user: existing });
        return;
    }
    if (existing.role === client_1.Role.SUPER_ADMIN) {
        const remaining = await prisma_1.prisma.user.count({ where: { role: client_1.Role.SUPER_ADMIN, isActive: true } });
        if (remaining <= 1)
            throw (0, errors_1.conflict)("At least one active SUPER_ADMIN account is required");
    }
    const user = await prisma_1.prisma.user.update({ where: { id: existing.id }, data: { role }, select: userSelect });
    await (0, audit_1.writeAudit)({
        req,
        action: "USER_ROLE_UPDATE",
        entityType: "User",
        entityId: user.id,
        oldData: { role: existing.role },
        newData: { role: user.role },
    });
    (0, http_1.sendSuccess)(res, { user });
});
// PATCH /api/users/:id — admin account management (no role changes here)
router.patch("/:id", auth_1.authenticate, (0, auth_1.requireRole)(...auth_1.ADMIN_ROLES), (0, validate_1.validateBody)(adminUpdateSchema), async (req, res) => {
    const existing = await prisma_1.prisma.user.findUnique({ where: { id: String(req.params.id) }, select: userSelect });
    if (!existing)
        throw (0, errors_1.notFound)("User");
    const input = req.body;
    if (existing.id === req.user.id && input.isActive === false) {
        throw (0, errors_1.forbidden)("You cannot deactivate your own account");
    }
    if (existing.role === client_1.Role.SUPER_ADMIN && input.isActive === false) {
        const remaining = await prisma_1.prisma.user.count({ where: { role: client_1.Role.SUPER_ADMIN, isActive: true } });
        if (remaining <= 1)
            throw (0, errors_1.conflict)("At least one active SUPER_ADMIN account is required");
    }
    if (input.username && input.username !== existing.username) {
        const taken = await prisma_1.prisma.user.findUnique({ where: { username: input.username }, select: { id: true } });
        if (taken)
            throw (0, errors_1.conflict)("This username is already taken");
    }
    if (input.email && input.email !== existing.email) {
        const taken = await prisma_1.prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
        if (taken)
            throw (0, errors_1.conflict)("This email is already registered");
    }
    const data = {};
    if (input.name !== undefined)
        data.name = (0, sanitize_1.plainText)(input.name);
    if (input.username !== undefined)
        data.username = input.username;
    if (input.email !== undefined)
        data.email = input.email;
    if (input.bio !== undefined)
        data.bio = input.bio ? (0, sanitize_1.plainText)(input.bio) : null;
    if (input.isActive !== undefined)
        data.isActive = input.isActive;
    const user = await prisma_1.prisma.user.update({ where: { id: existing.id }, data, select: userSelect });
    await (0, audit_1.writeAudit)({
        req,
        action: "USER_UPDATE",
        entityType: "User",
        entityId: user.id,
        oldData: { name: existing.name, username: existing.username, email: existing.email, isActive: existing.isActive },
        newData: { name: user.name, username: user.username, email: user.email, isActive: user.isActive },
    });
    (0, http_1.sendSuccess)(res, { user });
});
exports.default = router;
//# sourceMappingURL=user.routes.js.map