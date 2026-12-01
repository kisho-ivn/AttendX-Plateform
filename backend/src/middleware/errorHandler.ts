import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AppError } from "../utils/errors";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Route not found" } });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ success: false, error: { code: err.code, message: err.message } });
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const field = first?.path.join(".");
    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: field ? `${field}: ${first.message}` : (first?.message ?? "Invalid input"),
        issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
    });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = (err.meta?.target as string[] | undefined)?.join(", ") ?? "field";
      const message = target.includes("phone")
        ? "This phone number is already registered to a member"
        : target.includes("name")
          ? "A team with this name already exists"
          : `Duplicate value for ${target}`;
      return res.status(409).json({ success: false, error: { code: "DUPLICATE", message } });
    }
    if (err.code === "P2025") {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Record not found" } });
    }
  }
  if (err && typeof err === "object" && "type" in err && (err as { type: string }).type === "entity.parse.failed") {
    return res.status(400).json({ success: false, error: { code: "BAD_JSON", message: "Invalid JSON body" } });
  }
  console.error(err);
  res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Something went wrong" } });
}
