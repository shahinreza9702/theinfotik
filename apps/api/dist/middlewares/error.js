"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.notFoundHandler = notFoundHandler;
exports.errorHandler = errorHandler;
const client_1 = require("@prisma/client");
const multer_1 = __importDefault(require("multer"));
const errors_1 = require("../utils/errors");
const env_1 = require("../config/env");
function notFoundHandler(req, _res, next) {
    next(new errors_1.AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, "NOT_FOUND"));
}
function errorHandler(err, _req, res, _next) {
    if (err instanceof errors_1.AppError) {
        res.status(err.status).json({
            success: false,
            error: { message: err.message, code: err.code, ...(err.details ? { details: err.details } : {}) },
        });
        return;
    }
    if (err instanceof multer_1.default.MulterError) {
        const message = err.code === "LIMIT_FILE_SIZE" ? "File is too large" : err.message;
        res.status(400).json({ success: false, error: { message, code: err.code } });
        return;
    }
    if (err instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        if (err.code === "P2002") {
            res.status(409).json({
                success: false,
                error: { message: "A record with this unique value already exists", code: "CONFLICT" },
            });
            return;
        }
        if (err.code === "P2025") {
            res.status(404).json({ success: false, error: { message: "Record not found", code: "NOT_FOUND" } });
            return;
        }
    }
    if (err instanceof SyntaxError &&
        "status" in err &&
        err.status === 400 &&
        "body" in err) {
        res.status(400).json({ success: false, error: { message: "Malformed JSON body", code: "BAD_REQUEST" } });
        return;
    }
    console.error("[error]", err);
    res.status(500).json({
        success: false,
        error: {
            message: "Internal server error",
            code: "INTERNAL_ERROR",
            ...(env_1.isProduction ? {} : { detail: err instanceof Error ? err.message : String(err) }),
        },
    });
}
//# sourceMappingURL=error.js.map