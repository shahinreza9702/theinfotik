"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.cookieOptions = exports.isProduction = exports.cookieNames = exports.corsOrigins = exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const node_path_1 = __importDefault(require("node:path"));
const v3_1 = require("zod/v3");
// Load .env from the api workspace first, then the repo root.
dotenv_1.default.config({ path: node_path_1.default.resolve(process.cwd(), ".env") });
dotenv_1.default.config({ path: node_path_1.default.resolve(process.cwd(), "../../.env") });
const boolFromString = v3_1.z.preprocess((value) => (typeof value === "string" ? value.toLowerCase() === "true" : value), v3_1.z.boolean());
const envSchema = v3_1.z.object({
    NODE_ENV: v3_1.z.enum(["development", "test", "production"]).default("development"),
    PORT: v3_1.z.coerce.number().int().positive().default(4000),
    DATABASE_URL: v3_1.z.string().min(1, "DATABASE_URL is required"),
    JWT_SECRET: v3_1.z.string().min(16, "JWT_SECRET must be at least 16 characters").default("dev-only-insecure-jwt-secret-change-me"),
    JWT_EXPIRES_IN: v3_1.z.string().default("7d"),
    CORS_ORIGINS: v3_1.z.string().default("http://localhost:3000"),
    API_PUBLIC_URL: v3_1.z.string().default("http://localhost:4000"),
    COOKIE_SECURE: boolFromString.default(false),
    COOKIE_SAMESITE: v3_1.z.enum(["lax", "strict", "none"]).default("lax"),
    UPLOAD_DIR: v3_1.z.string().default("uploads"),
    MAX_UPLOAD_BYTES: v3_1.z.coerce.number().int().positive().default(5 * 1024 * 1024),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
    throw new Error("Invalid environment configuration");
}
exports.env = parsed.data;
if (exports.env.NODE_ENV === "production" && exports.env.JWT_SECRET.startsWith("dev-only")) {
    throw new Error("JWT_SECRET must be set to a strong secret in production");
}
exports.corsOrigins = exports.env.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
exports.cookieNames = {
    auth: "theinfotik_token",
    csrf: "theinfotik_csrf",
};
exports.isProduction = exports.env.NODE_ENV === "production";
exports.cookieOptions = {
    secure: exports.isProduction || exports.env.COOKIE_SECURE || exports.env.COOKIE_SAMESITE === "none",
    sameSite: exports.env.COOKIE_SAMESITE,
    path: "/",
};
//# sourceMappingURL=env.js.map