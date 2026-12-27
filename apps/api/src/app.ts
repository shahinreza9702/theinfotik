import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { corsOrigins, env } from "./config/env";
import { prisma } from "./database/prisma";
import { issueCsrfToken, verifyCsrfToken } from "./middlewares/csrf";
import { errorHandler, notFoundHandler } from "./middlewares/error";
import { apiLimiter } from "./middlewares/rateLimit";
import { uploadDir } from "./modules/media/media.routes";
import apiRoutes from "./routes/index";

export function createApp() {
  const app = express();

  if (env.NODE_ENV === "production") app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: env.NODE_ENV === "production" ? undefined : false,
    })
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("Origin not allowed by CORS policy"));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
    })
  );
  app.use(compression());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: false, limit: "2mb" }));
  app.use(cookieParser());

  // Uploaded media (dev/local storage)
  app.use("/uploads", express.static(uploadDir, { maxAge: "7d", dotfiles: "deny", index: false }));

  // Public health probe. Intentionally returns only minimal, non-sensitive fields.
  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$runCommandRaw({ ping: 1 });
      res.status(200).json({
        status: "ok",
        database: "connected",
        provider: "mongodb",
      });
    } catch {
      res.status(503).json({
        status: "error",
        database: "unavailable",
        provider: "mongodb",
      });
    }
  });

  app.use("/api", apiLimiter, issueCsrfToken, verifyCsrfToken, apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

// Vercel's Express runtime detects src/app as the function entrypoint and
// requires a default exported Express application.
export default createApp();

// Re-export so media module consumers can import from one place
export { prisma };
