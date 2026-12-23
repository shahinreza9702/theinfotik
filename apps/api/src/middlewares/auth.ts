import { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { cookieNames, cookieOptions, env } from "../config/env";
import { prisma } from "../database/prisma";
import { forbidden, unauthorized } from "../utils/errors";
import { AuthUser } from "../types/express";

export const STAFF_ROLES: Role[] = [Role.EDITOR, Role.ADMIN, Role.SUPER_ADMIN];
export const ADMIN_ROLES: Role[] = [Role.ADMIN, Role.SUPER_ADMIN];
export const AUTHOR_ROLES: Role[] = [Role.AUTHOR, Role.EDITOR, Role.ADMIN, Role.SUPER_ADMIN];
export const MODERATION_ROLES: Role[] = [Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN];

export interface JwtPayload {
  sub: string;
  role: Role;
}

export function signAuthToken(user: { id: string; role: Role }): string {
  return jwt.sign({ sub: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}

export function setAuthCookie(res: Parameters<RequestHandler>[1], token: string) {
  res.cookie(cookieNames.auth, token, {
    ...cookieOptions,
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res: Parameters<RequestHandler>[1]) {
  res.clearCookie(cookieNames.auth, {
    ...cookieOptions,
    httpOnly: true,
  });
}

async function resolveUserFromRequest(req: Parameters<RequestHandler>[0]): Promise<AuthUser | null> {
  const token = req.cookies?.[cookieNames.auth];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    if (!payload?.sub) return null;
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, name: true, username: true, email: true, role: true, avatarUrl: true, isActive: true },
    });
    if (!user || !user.isActive) return null;
    return {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
    };
  } catch {
    return null;
  }
}

export const optionalAuth: RequestHandler = async (req, _res, next) => {
  req.user = (await resolveUserFromRequest(req)) ?? undefined;
  next();
};

export const authenticate: RequestHandler = async (req, _res, next) => {
  const user = await resolveUserFromRequest(req);
  if (!user) {
    next(unauthorized());
    return;
  }
  req.user = user;
  next();
};

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(forbidden());
      return;
    }
    next();
  };
}
