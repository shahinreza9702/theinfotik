"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticate = exports.optionalAuth = exports.MODERATION_ROLES = exports.AUTHOR_ROLES = exports.ADMIN_ROLES = exports.STAFF_ROLES = void 0;
exports.signAuthToken = signAuthToken;
exports.setAuthCookie = setAuthCookie;
exports.clearAuthCookie = clearAuthCookie;
exports.requireRole = requireRole;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const client_1 = require("@prisma/client");
const env_1 = require("../config/env");
const prisma_1 = require("../database/prisma");
const errors_1 = require("../utils/errors");
exports.STAFF_ROLES = [client_1.Role.EDITOR, client_1.Role.ADMIN, client_1.Role.SUPER_ADMIN];
exports.ADMIN_ROLES = [client_1.Role.ADMIN, client_1.Role.SUPER_ADMIN];
exports.AUTHOR_ROLES = [client_1.Role.AUTHOR, client_1.Role.EDITOR, client_1.Role.ADMIN, client_1.Role.SUPER_ADMIN];
exports.MODERATION_ROLES = [client_1.Role.MODERATOR, client_1.Role.ADMIN, client_1.Role.SUPER_ADMIN];
function signAuthToken(user) {
    return jsonwebtoken_1.default.sign({ sub: user.id, role: user.role }, env_1.env.JWT_SECRET, {
        expiresIn: env_1.env.JWT_EXPIRES_IN,
    });
}
function setAuthCookie(res, token) {
    res.cookie(env_1.cookieNames.auth, token, {
        ...env_1.cookieOptions,
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
}
function clearAuthCookie(res) {
    res.clearCookie(env_1.cookieNames.auth, {
        ...env_1.cookieOptions,
        httpOnly: true,
    });
}
async function resolveUserFromRequest(req) {
    const token = req.cookies?.[env_1.cookieNames.auth];
    if (!token)
        return null;
    try {
        const payload = jsonwebtoken_1.default.verify(token, env_1.env.JWT_SECRET);
        if (!payload?.sub)
            return null;
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: payload.sub },
            select: { id: true, name: true, username: true, email: true, role: true, avatarUrl: true, isActive: true },
        });
        if (!user || !user.isActive)
            return null;
        return {
            id: user.id,
            name: user.name,
            username: user.username,
            email: user.email,
            role: user.role,
            avatarUrl: user.avatarUrl,
        };
    }
    catch {
        return null;
    }
}
const optionalAuth = async (req, _res, next) => {
    req.user = (await resolveUserFromRequest(req)) ?? undefined;
    next();
};
exports.optionalAuth = optionalAuth;
const authenticate = async (req, _res, next) => {
    const user = await resolveUserFromRequest(req);
    if (!user) {
        next((0, errors_1.unauthorized)());
        return;
    }
    req.user = user;
    next();
};
exports.authenticate = authenticate;
function requireRole(...roles) {
    return (req, _res, next) => {
        if (!req.user) {
            next((0, errors_1.unauthorized)());
            return;
        }
        if (!roles.includes(req.user.role)) {
            next((0, errors_1.forbidden)());
            return;
        }
        next();
    };
}
//# sourceMappingURL=auth.js.map