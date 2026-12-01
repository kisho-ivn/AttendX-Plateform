import type { Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { CHECKIN_COOKIE, cookieOptions, signCheckinToken } from "../middleware/auth";
import * as checkin from "../services/checkinService";
import { publicSessionView } from "../services/sessionService";
import { AppError } from "../utils/errors";

export async function getSessionByToken(req: Request, res: Response) {
  const token = String(req.params.token);
  const session = token.length <= 100 ? await prisma.attendanceSession.findUnique({ where: { token } }) : null;
  if (!session) throw new AppError(404, "INVALID_QR", "Invalid QR code. Please scan the QR shown by the organizers.");
  res.json({ success: true, data: publicSessionView(session) });
}

export async function lookup(req: Request, res: Response) {
  const data = await checkin.lookup(req.body.token, req.body.phone);
  res.json({ success: true, data });
}

export async function confirm(req: Request, res: Response) {
  const claims = await checkin.confirm(req.body.token, req.body.phone);
  res.cookie(CHECKIN_COOKIE, signCheckinToken(claims), cookieOptions(15 * 60_000));
  res.json({ success: true, data: { ok: true } });
}

export async function getTeam(req: Request, res: Response) {
  const data = await checkin.getTeamForCheckin(req.checkin!);
  res.json({ success: true, data });
}

export async function submit(req: Request, res: Response) {
  const data = await checkin.submit(req.checkin!, req.body);
  // Keep the cookie alive for another 15 minutes so the team can fix a mistake.
  res.cookie(CHECKIN_COOKIE, signCheckinToken(req.checkin!), cookieOptions(15 * 60_000));
  res.json({ success: true, data });
}

export async function exit(_req: Request, res: Response) {
  res.clearCookie(CHECKIN_COOKIE, { path: "/" });
  res.json({ success: true, data: { ok: true } });
}
