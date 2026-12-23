"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.prisma = void 0;
exports.createApp = createApp;
const compression_1 = __importDefault(require("compression"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const env_1 = require("./config/env");
const prisma_1 = require("./database/prisma");
Object.defineProperty(exports, "prisma", { enumerable: true, get: function () { return prisma_1.prisma; } });
const csrf_1 = require("./middlewares/csrf");
const error_1 = require("./middlewares/error");
const rateLimit_1 = require("./middlewares/rateLimit");
const media_routes_1 = require("./modules/media/media.routes");
const index_1 = __importDefault(require("./routes/index"));
const http_1 = require("./utils/http");
function createApp() {
    const app = (0, express_1.default)();
    if (env_1.env.NODE_ENV === "production")
        app.set("trust proxy", 1);
    app.disable("x-powered-by");
    app.use((0, helmet_1.default)({
        crossOriginResourcePolicy: { policy: "cross-origin" },
        contentSecurityPolicy: env_1.env.NODE_ENV === "production" ? undefined : false,
    }));
    app.use((0, cors_1.default)({
        origin(origin, callback) {
            if (!origin || env_1.corsOrigins.includes(origin)) {
                callback(null, true);
                return;
            }
            callback(new Error("Origin not allowed by CORS policy"));
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
    }));
    app.use((0, compression_1.default)());
    app.use(express_1.default.json({ limit: "2mb" }));
    app.use(express_1.default.urlencoded({ extended: false, limit: "2mb" }));
    app.use((0, cookie_parser_1.default)());
    // Uploaded media (dev/local storage)
    app.use("/uploads", express_1.default.static(media_routes_1.uploadDir, { maxAge: "7d", dotfiles: "deny", index: false }));
    app.get("/api/health", async (_req, res) => {
        try {
            await prisma_1.prisma.$queryRaw `SELECT 1`;
            (0, http_1.sendSuccess)(res, { status: "ok", database: "connected", timestamp: new Date().toISOString() });
        }
        catch {
            res.status(503).json({
                success: false,
                error: { message: "Database unavailable", code: "DB_UNAVAILABLE" },
            });
        }
    });
    app.use("/api", rateLimit_1.apiLimiter, csrf_1.issueCsrfToken, csrf_1.verifyCsrfToken, index_1.default);
    app.use(error_1.notFoundHandler);
    app.use(error_1.errorHandler);
    return app;
}
//# sourceMappingURL=app.js.map