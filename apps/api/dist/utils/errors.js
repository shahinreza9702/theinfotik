"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.conflict = exports.badRequest = exports.unauthorized = exports.forbidden = exports.notFound = exports.AppError = void 0;
class AppError extends Error {
    status;
    code;
    details;
    constructor(status, message, code = "ERROR", details) {
        super(message);
        this.name = "AppError";
        this.status = status;
        this.code = code;
        this.details = details;
    }
}
exports.AppError = AppError;
const notFound = (entity = "Resource") => new AppError(404, `${entity} not found`, "NOT_FOUND");
exports.notFound = notFound;
const forbidden = (message = "You do not have permission to perform this action") => new AppError(403, message, "FORBIDDEN");
exports.forbidden = forbidden;
const unauthorized = (message = "Authentication required") => new AppError(401, message, "UNAUTHORIZED");
exports.unauthorized = unauthorized;
const badRequest = (message, details) => new AppError(400, message, "BAD_REQUEST", details);
exports.badRequest = badRequest;
const conflict = (message, details) => new AppError(409, message, "CONFLICT", details);
exports.conflict = conflict;
//# sourceMappingURL=errors.js.map