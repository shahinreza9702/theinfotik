"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.asyncHandler = void 0;
exports.sendSuccess = sendSuccess;
exports.getPagination = getPagination;
exports.paginationMeta = paginationMeta;
const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};
exports.asyncHandler = asyncHandler;
function sendSuccess(res, data, meta, status = 200) {
    return res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
}
function getPagination(query, defaults = { page: 1, limit: 12 }) {
    const rawPage = Number(query.page ?? defaults.page);
    const rawLimit = Number(query.limit ?? defaults.limit);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : defaults.page;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 50) : defaults.limit;
    return { page, limit, skip: (page - 1) * limit, take: limit };
}
function paginationMeta(total, page, limit) {
    return {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
    };
}
//# sourceMappingURL=http.js.map