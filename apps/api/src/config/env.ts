import dotenv from "dotenv";
import path from "node:path";
import { z } from "zod";

// Load .env from the api workspace first, then the repo root.
dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });

const boolFromString = z.preprocess(
  (value) => (typeof value === "string" ? value.toLowerCase() === "true" : value),
  z.boolean()
);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  MONGODB_DB: z.string().default("theinfotik"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters").default("dev-only-insecure-jwt-secret-change-me"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
  API_PUBLIC_URL: z.string().default("http://localhost:5000"),
  COOKIE_SECURE: boolFromString.default(false),
  COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),
  UPLOAD_DIR: z.string().default("uploads"),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(5 * 1024 * 1024),
  IMGBB_API_KEY: z.string().trim().default(""),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment configuration");
}

export const env = parsed.data;

if (env.NODE_ENV === "production" && env.JWT_SECRET.startsWith("dev-only")) {
  throw new Error("JWT_SECRET must be set to a strong secret in production");
}

export const corsOrigins = env.CORS_ORIGINS.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

export const cookieNames = {
  auth: "theinfotik_token",
  csrf: "theinfotik_csrf",
} as const;

export const isProduction = env.NODE_ENV === "production";

export const cookieOptions = {
  secure: isProduction || env.COOKIE_SECURE || env.COOKIE_SAMESITE === "none",
  sameSite: env.COOKIE_SAMESITE,
  path: "/",
} as const;