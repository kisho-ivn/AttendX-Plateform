import type { AttendanceSession } from "@prisma/client";
import QRCode from "qrcode";
import { config } from "../config";
import { prisma } from "../lib/prisma";
import { AppError, notFound } from "../utils/errors";
import { generateSessionToken } from "../utils/token";

export type SessionState = "OPEN" | "INACTIVE" | "NOT_STARTED" | "ENDED";

export function getSessionState(session: AttendanceSession, now = new Date()): SessionState {
  if (!session.isActive) return "INACTIVE";
  if (session.startsAt && now < session.startsAt) return "NOT_STARTED";
  if (session.endsAt && now > session.endsAt) return "ENDED";
  return "OPEN";
}

export function publicSessionView(session: AttendanceSession) {
  return {
    id: session.id,
    name: session.name,
    type: session.type,
    date: session.date.toISOString().slice(0, 10),
    startsAt: session.startsAt,
    endsAt: session.endsAt,
    state: getSessionState(session),
  };
}

/** Throws a user-friendly error unless the session for this token is open for check-in. */
export async function requireOpenSessionByToken(token: string): Promise<AttendanceSession> {
  const session = await prisma.attendanceSession.findUnique({ where: { token } });
  if (!session) throw new AppError(404, "INVALID_QR", "Invalid QR code. Please scan the QR shown by the organizers.");
  return assertOpen(session);
}

export function assertOpen(session: AttendanceSession): AttendanceSession {
  const state = getSessionState(session);
  if (state === "INACTIVE" || state === "ENDED") {
    throw new AppError(403, "SESSION_CLOSED", "This check-in session is closed.");
  }
  if (state === "NOT_STARTED") {
    const time = session.startsAt!.toLocaleTimeString("en-LK", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Colombo",
    });
    throw new AppError(403, "SESSION_NOT_STARTED", `Check-in opens at ${time}.`);
  }
  return session;
}

export function checkinUrl(token: string, baseUrl = config.publicAppUrl): string {
  return `${baseUrl.replace(/\/$/, "")}/checkin?s=${encodeURIComponent(token)}`;
}

export async function listSessions() {
  const sessions = await prisma.attendanceSession.findMany({
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    include: { _count: { select: { checkins: true } } },
  });
  return sessions.map((s) => ({
    ...s,
    date: s.date.toISOString().slice(0, 10),
    state: getSessionState(s),
    checkinCount: s._count.checkins,
    checkinUrl: checkinUrl(s.token),
  }));
}

export async function getSession(id: string) {
  const session = await prisma.attendanceSession.findUnique({ where: { id } });
  if (!session) throw notFound("Session not found");
  return {
    ...session,
    date: session.date.toISOString().slice(0, 10),
    state: getSessionState(session),
    checkinUrl: checkinUrl(session.token),
  };
}

export async function createSession(input: {
  name: string;
  type: "FIRST" | "SECOND";
  date: string;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive: boolean;
}) {
  return prisma.attendanceSession.create({
    data: {
      name: input.name,
      type: input.type,
      date: new Date(`${input.date}T00:00:00.000Z`),
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      isActive: input.isActive,
      token: generateSessionToken(),
    },
  });
}

export async function updateSession(
  id: string,
  input: {
    name?: string;
    type?: "FIRST" | "SECOND";
    date?: string;
    startsAt?: string | null;
    endsAt?: string | null;
    isActive?: boolean;
  },
) {
  const existing = await prisma.attendanceSession.findUnique({ where: { id } });
  if (!existing) throw notFound("Session not found");
  const startsAt = input.startsAt === undefined ? existing.startsAt : input.startsAt ? new Date(input.startsAt) : null;
  const endsAt = input.endsAt === undefined ? existing.endsAt : input.endsAt ? new Date(input.endsAt) : null;
  if (startsAt && endsAt && startsAt >= endsAt) {
    throw new AppError(400, "VALIDATION_ERROR", "End time must be after start time");
  }
  return prisma.attendanceSession.update({
    where: { id },
    data: {
      name: input.name,
      type: input.type,
      date: input.date ? new Date(`${input.date}T00:00:00.000Z`) : undefined,
      startsAt,
      endsAt,
      isActive: input.isActive,
    },
  });
}

export async function regenerateToken(id: string) {
  await getSession(id);
  return prisma.attendanceSession.update({ where: { id }, data: { token: generateSessionToken() } });
}

export async function deleteSession(id: string) {
  await getSession(id);
  await prisma.attendanceSession.delete({ where: { id } });
}

export async function sessionQrPng(id: string, baseUrl?: string): Promise<Buffer> {
  const session = await getSession(id);
  return QRCode.toBuffer(checkinUrl(session.token, baseUrl), { width: 800, margin: 2, errorCorrectionLevel: "M" });
}
