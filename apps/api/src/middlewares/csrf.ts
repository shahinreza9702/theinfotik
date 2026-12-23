import { RequestHandler } from "express";
import crypto from "node:crypto";
import { cookieNames, cookieOptions } from "../config/env";
import { AppError } from "../utils/errors";

const CSRF_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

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
  if (!UNSAFE_METHODS.has(req.method)) {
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
