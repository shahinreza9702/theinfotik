import { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import multer from "multer";
import { AppError } from "../utils/errors";

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`, "NOT_FOUND"));
}

function sendError(
  res: Response,
  status: number,
  message: string,
  code: string,
  details?: unknown
) {
  res.status(status).json({
    success: false,
    error: { message, code, ...(details ? { details } : {}) },
  });
}

function logError(err: unknown) {
  // Log only non-sensitive identifiers. Prisma messages can contain document
  // fields or connection details, so never dump the raw error object.
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    console.error(`[error] PrismaKnownError code=${err.code}`);
  } else if (err instanceof Prisma.PrismaClientInitializationError) {
    console.error(`[error] PrismaInitializationError code=${err.errorCode ?? "unknown"}`);
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    console.error("[error] PrismaValidationError");
  } else if (err instanceof Prisma.PrismaClientUnknownRequestError) {
    console.error("[error] PrismaUnknownRequestError");
  } else if (err instanceof Error) {
    console.error(`[error] ${err.name}`);
  } else {
    console.error("[error] UnknownError");
  }
}

function isConnectionAuthError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : "";
  return /SCRAM failure|Authentication failed|bad auth/i.test(message);
}

function isConnectionError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientInitializationError) return true;
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    // P1000..P1017 are Prisma connection / authentication error codes.
    return /^P10(0\d|1[0-7])$/.test(err.code);
  }
  return false;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return;

  if (err instanceof AppError) {
    sendError(res, err.status, err.message, err.code, err.details);
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "File is too large"
        : err.code === "LIMIT_FILE_COUNT"
          ? "Only one image can be uploaded at a time"
          : "Invalid file upload";
    sendError(res, 400, message, err.code);
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      sendError(res, 409, "A record with this unique value already exists", "CONFLICT");
      return;
    }
    if (err.code === "P2025") {
      sendError(res, 404, "Record not found", "NOT_FOUND");
      return;
    }
    if (err.code === "P2003" || err.code === "P2014") {
      sendError(res, 409, "This record is still referenced by other data", "RELATION_CONFLICT");
      return;
    }
    if (err.code === "P2023") {
      if (/malformed objectid|invalid objectid|objectid/i.test(err.message)) {
        sendError(res, 400, "Invalid identifier", "INVALID_ID");
      } else {
        logError(err);
        sendError(res, 500, "The stored record is in an unexpected format", "DATA_INCONSISTENCY");
      }
      return;
    }
    if (err.code === "P2032" || err.code === "P2028" || err.code === "P2010") {
      logError(err);
      sendError(res, 500, "The stored record is in an unexpected format", "DATA_INCONSISTENCY");
      return;
    }
    if (isConnectionError(err)) {
      logError(err);
      if (isConnectionAuthError(err)) {
        sendError(res, 503, "Database authentication failed", "DB_AUTH_FAILED");
      } else {
        sendError(res, 503, "Database connection failed", "DB_CONNECTION_FAILED");
      }
      return;
    }
    logError(err);
    sendError(res, 500, "Internal server error", "INTERNAL_ERROR");
    return;
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    logError(err);
    if (isConnectionAuthError(err)) {
      sendError(res, 503, "Database authentication failed", "DB_AUTH_FAILED");
    } else {
      sendError(res, 503, "Database connection failed", "DB_CONNECTION_FAILED");
    }
    return;
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    logError(err);
    sendError(res, 500, "Internal server error", "INTERNAL_ERROR");
    return;
  }

  if (err instanceof Prisma.PrismaClientUnknownRequestError) {
    // This is usually a query/data issue (e.g. malformed legacy data), not a
    // connection outage. Do not mislabel it as "Database connection failed".
    logError(err);
    sendError(res, 500, "Internal server error", "INTERNAL_ERROR");
    return;
  }

  if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as SyntaxError & { status?: number }).status === 400 &&
    "body" in err
  ) {
    sendError(res, 400, "Malformed JSON body", "BAD_REQUEST");
    return;
  }

  const httpError = err as { status?: number; type?: string; message?: string };
  if (httpError?.type === "entity.too.large" || httpError?.status === 413) {
    sendError(res, 413, "Request body is too large", "PAYLOAD_TOO_LARGE");
    return;
  }
  if (httpError?.message && /Origin not allowed by CORS policy/i.test(httpError.message)) {
    sendError(res, 403, "Origin not allowed", "CORS_DENIED");
    return;
  }

  logError(err);
  sendError(res, 500, "Internal server error", "INTERNAL_ERROR");
}
