"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateBody = validateBody;
exports.validateQuery = validateQuery;
exports.getValidatedQuery = getValidatedQuery;
const errors_1 = require("../utils/errors");
function formatZodError(error) {
    return error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
    }));
}
function validateBody(schema) {
    return (req, _res, next) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            next(new errors_1.AppError(422, "Validation failed", "VALIDATION_ERROR", formatZodError(result.error)));
            return;
        }
        req.body = result.data;
        next();
    };
}
function validateQuery(schema) {
    return (req, _res, next) => {
        const result = schema.safeParse(req.query);
        if (!result.success) {
            next(new errors_1.AppError(422, "Invalid query parameters", "VALIDATION_ERROR", formatZodError(result.error)));
            return;
        }
        // Express 5 req.query is a getter; keep a parsed copy on res.locals
        _res.locals.query = result.data;
        next();
    };
}
function getValidatedQuery(res, fallback) {
    return res.locals.query ?? fallback;
}
//# sourceMappingURL=validate.js.map