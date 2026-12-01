import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import { forbidden, unauthorized } from "../utils/errors";

export const ADMIN_COOKIE = "admin_token";
export const CHECKIN_COOKIE = "checkin_token";

export type AdminRole = "ADMIN" | "VOLUNTEER";

export interface AdminClaims {
  sub: string;
  name: string;
  email: string;
  role: AdminRole;
}

export interface CheckinClaims {
  teamId: string;
  sessionId: string;
  phone: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      admin?: AdminClaims;
      checkin?: CheckinClaims;
    }
  }
}

export function signAdminToken(claims: AdminClaims): string {
  const { sub, name, email, role } = claims;
  return jwt.sign({ sub, name, email, role }, config.jwtSecret, { expiresIn: "12h" });
}

export function verifyAdminToken(token: string): AdminClaims | null {
  try {
    return jwt.verify(token, config.jwtSecret) as AdminClaims;
  } catch {
    return null;
  }
}

export function signCheckinToken(claims: CheckinClaims): string {
  // Copy only our fields; a decoded token also carries iat/exp, which jwt.sign rejects.
  const { teamId, sessionId, phone } = claims;
  return jwt.sign({ teamId, sessionId, phone }, config.checkinSecret, { expiresIn: "15m" });
}

export const cookieOptions = (maxAgeMs: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: config.isProd,
  maxAge: maxAgeMs,
  path: "/",
});

/** Requires a logged-in admin. Pass roles to restrict further. */
export function requireAdmin(...roles: AdminRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const token = req.cookies?.[ADMIN_COOKIE];
    const claims = token ? verifyAdminToken(token) : null;
    if (!claims) return next(unauthorized());
    if (roles.length > 0 && !roles.includes(claims.role)) return next(forbidden());
    req.admin = claims;
    next();
  };
}

export function requireCheckin(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[CHECKIN_COOKIE];
  if (!token) return next(unauthorized("Your check-in expired. Please scan the QR code again."));
  try {
    req.checkin = jwt.verify(token, config.checkinSecret) as CheckinClaims;
    next();
  } catch {
    next(unauthorized("Your check-in expired. Please scan the QR code again."));
  }
}
