import { RequestHandler } from "express";
import { ZodError, ZodType } from "zod";
import { AppError } from "../utils/errors";

function formatZodError(error: ZodError) {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(new AppError(422, "Validation failed", "VALIDATION_ERROR", formatZodError(result.error)));
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(new AppError(422, "Invalid query parameters", "VALIDATION_ERROR", formatZodError(result.error)));
      return;
    }
    // Express 5 req.query is a getter; keep a parsed copy on res.locals
    _res.locals.query = result.data;
    next();
  };
}

export function getValidatedQuery<T>(res: { locals: Record<string, any> }, fallback: T): T {
  return (res.locals.query as T) ?? fallback;
}
