import { RequestHandler } from "express";
import crypto from "node:crypto";
import { cookieNames, cookieOptions } from "../config/env";
import { AppError } from "../utils/errors";

const CSRF_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const PUBLIC_LOGIN_PATH = "/auth/login";

export const issueCsrfToken: RequestHandler = (req, res, next) => {
  let token = req.cookies?.[cookieNames.csrf];
  if (!token || typeof token !== "string" || token.length < 32) {
    token = crypto.randomBytes(32).toString("hex");
    res.cookie(cookieNames.csrf, token, {
      ...cookieOptions,
      httpOnly: false,
      maxAge: CSRF_MAX_AGE,
    });
  }
  res.locals.csrfToken = token;
  next();
};

/**
 * Double-submit cookie CSRF protection. State-changing requests must send the
 * value of the readable CSRF cookie in the `x-csrf-token` header.
 */
export const verifyCsrfToken: RequestHandler = (req, _res, next) => {
  // Login creates the session and may be the first cross-origin request, so
  // it cannot depend on a previously established CSRF cookie. All other
  // state-changing requests remain protected by the double-submit token.
  if (!UNSAFE_METHODS.has(req.method) || (req.method === "POST" && req.path === PUBLIC_LOGIN_PATH)) {
    next();
    return;
  }
  const cookieToken = req.cookies?.[cookieNames.csrf];
  const headerToken = req.get("x-csrf-token");
  if (
    typeof cookieToken !== "string" ||
    typeof headerToken !== "string" ||
    cookieToken.length < 32 ||
    cookieToken.length !== headerToken.length ||
    !crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))
  ) {
    next(new AppError(403, "Invalid or missing CSRF token", "CSRF_FAILED"));
    return;
  }
  next();
};
