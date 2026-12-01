import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

/** Validates req.body (replaced with the parsed value) or req.query (read it with getQuery). */
export function validate(schema: ZodType, source: "body" | "query" = "body") {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(source === "body" ? req.body : req.query);
    if (!result.success) return next(result.error);
    if (source === "body") req.body = result.data;
    // Express 5 makes req.query read-only, so parsed query is stored separately.
    else Object.defineProperty(req, "validatedQuery", { value: result.data, enumerable: true });
    next();
  };
}

export function getQuery<T>(req: Request): T {
  return (req as unknown as { validatedQuery: T }).validatedQuery;
}
