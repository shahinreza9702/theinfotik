"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyCsrfToken = exports.issueCsrfToken = void 0;
const node_crypto_1 = __importDefault(require("node:crypto"));
const env_1 = require("../config/env");
const errors_1 = require("../utils/errors");
const CSRF_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const issueCsrfToken = (req, res, next) => {
    let token = req.cookies?.[env_1.cookieNames.csrf];
    if (!token || typeof token !== "string" || token.length < 32) {
        token = node_crypto_1.default.randomBytes(32).toString("hex");
        res.cookie(env_1.cookieNames.csrf, token, {
            ...env_1.cookieOptions,
            httpOnly: false,
            maxAge: CSRF_MAX_AGE,
        });
    }
    res.locals.csrfToken = token;
    next();
};
exports.issueCsrfToken = issueCsrfToken;
/**
 * Double-submit cookie CSRF protection. State-changing requests must send the
 * value of the readable CSRF cookie in the `x-csrf-token` header.
 */
const verifyCsrfToken = (req, _res, next) => {
    if (!UNSAFE_METHODS.has(req.method)) {
        next();
        return;
    }
    const cookieToken = req.cookies?.[env_1.cookieNames.csrf];
    const headerToken = req.get("x-csrf-token");
    if (typeof cookieToken !== "string" ||
        typeof headerToken !== "string" ||
        cookieToken.length < 32 ||
        cookieToken.length !== headerToken.length ||
        !node_crypto_1.default.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))) {
        next(new errors_1.AppError(403, "Invalid or missing CSRF token", "CSRF_FAILED"));
        return;
    }
    next();
};
exports.verifyCsrfToken = verifyCsrfToken;
//# sourceMappingURL=csrf.js.map