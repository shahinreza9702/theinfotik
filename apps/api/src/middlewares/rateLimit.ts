import rateLimit from "express-rate-limit";
import { isProduction } from "../config/env";

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isProduction ? 600 : 5000,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, error: { message: "Too many requests, please try again later.", code: "RATE_LIMITED" } },
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isProduction ? 15 : 200,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, error: { message: "Too many login attempts. Please try again later.", code: "RATE_LIMITED" } },
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: isProduction ? 10 : 200,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, error: { message: "Too many accounts created. Please try again later.", code: "RATE_LIMITED" } },
});

export const commentLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: isProduction ? 30 : 500,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, error: { message: "Too many comments. Please slow down.", code: "RATE_LIMITED" } },
});

export const publicAdsLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: isProduction ? 900 : 5000,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, error: { message: "Too many advertisement requests.", code: "RATE_LIMITED" } },
});

export const newsletterLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isProduction ? 10 : 200,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, error: { message: "Too many subscription attempts.", code: "RATE_LIMITED" } },
});
