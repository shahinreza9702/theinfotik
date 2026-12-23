"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.newsletterLimiter = exports.commentLimiter = exports.registerLimiter = exports.loginLimiter = exports.apiLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const env_1 = require("../config/env");
exports.apiLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    limit: env_1.isProduction ? 600 : 5000,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, error: { message: "Too many requests, please try again later.", code: "RATE_LIMITED" } },
});
exports.loginLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    limit: env_1.isProduction ? 15 : 200,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, error: { message: "Too many login attempts. Please try again later.", code: "RATE_LIMITED" } },
});
exports.registerLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 60 * 1000,
    limit: env_1.isProduction ? 10 : 200,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, error: { message: "Too many accounts created. Please try again later.", code: "RATE_LIMITED" } },
});
exports.commentLimiter = (0, express_rate_limit_1.default)({
    windowMs: 10 * 60 * 1000,
    limit: env_1.isProduction ? 30 : 500,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, error: { message: "Too many comments. Please slow down.", code: "RATE_LIMITED" } },
});
exports.newsletterLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    limit: env_1.isProduction ? 10 : 200,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, error: { message: "Too many subscription attempts.", code: "RATE_LIMITED" } },
});
//# sourceMappingURL=rateLimit.js.map