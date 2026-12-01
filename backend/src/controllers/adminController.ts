import type { Request, Response } from "express";
import { ADMIN_COOKIE, cookieOptions, signAdminToken } from "../middleware/auth";
import { getQuery } from "../middleware/validate";
import * as auth from "../services/authService";
import * as reports from "../services/reportService";
import * as sessions from "../services/sessionService";
import * as teams from "../services/teamService";

const id = (req: Request, key = "id") => String(req.params[key]);

// ---------- auth ----------
export async function login(req: Request, res: Response) {
  const claims = await auth.login(req.body.email, req.body.password);
  res.cookie(ADMIN_COOKIE, signAdminToken(claims), cookieOptions(12 * 60 * 60_000));
  res.json({ success: true, data: { name: claims.name, email: claims.email, role: claims.role } });
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie(ADMIN_COOKIE, { path: "/" });
  res.json({ success: true, data: { ok: true } });
}

export async function me(req: Request, res: Response) {
  const { sub, name, email, role } = req.admin!;
  res.json({ success: true, data: { id: sub, name, email, role } });
}

export async function listUsers(_req: Request, res: Response) {
  res.json({ success: true, data: await auth.listUsers() });
}

export async function createUser(req: Request, res: Response) {
  res.status(201).json({ success: true, data: await auth.createUser(req.body) });
}

export async function deleteUser(req: Request, res: Response) {
  await auth.deleteUser(req.admin!.sub, id(req));
  res.json({ success: true, data: { ok: true } });
}

// ---------- dashboard ----------
export async function dashboard(req: Request, res: Response) {
  const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId : undefined;
  res.json({ success: true, data: await reports.dashboard(sessionId) });
}

// ---------- teams ----------
export async function listTeams(req: Request, res: Response) {
  res.json({ success: true, data: await teams.listTeams(getQuery(req)) });
}

export async function getTeam(req: Request, res: Response) {
  res.json({ success: true, data: await teams.getTeamDetail(id(req)) });
}

export async function createTeam(req: Request, res: Response) {
  res.status(201).json({ success: true, data: await teams.createTeam(req.admin!.email, req.body) });
}

export async function updateTeam(req: Request, res: Response) {
  res.json({ success: true, data: await teams.updateTeam(req.admin!.email, id(req), req.body) });
}

export async function deleteTeam(req: Request, res: Response) {
  await teams.deleteTeam(id(req));
  res.json({ success: true, data: { ok: true } });
}

export async function addMember(req: Request, res: Response) {
  res.status(201).json({ success: true, data: await teams.addMember(req.admin!.email, id(req), req.body) });
}

export async function updateMember(req: Request, res: Response) {
  res.json({ success: true, data: await teams.updateMember(req.admin!.email, id(req), id(req, "memberId"), req.body) });
}

export async function deleteMember(req: Request, res: Response) {
  await teams.deleteMember(req.admin!.email, id(req), id(req, "memberId"));
  res.json({ success: true, data: { ok: true } });
}

export async function importPreview(req: Request, res: Response) {
  res.json({ success: true, data: await teams.previewImport(req.body.rows) });
}

export async function importConfirm(req: Request, res: Response) {
  res.json({ success: true, data: await teams.confirmImport(req.admin!.email, req.body.rows) });
}

// ---------- sessions ----------
export async function listSessions(_req: Request, res: Response) {
  res.json({ success: true, data: await sessions.listSessions() });
}

export async function getSession(req: Request, res: Response) {
  res.json({ success: true, data: await sessions.getSession(id(req)) });
}

export async function createSession(req: Request, res: Response) {
  res.status(201).json({ success: true, data: await sessions.createSession(req.body) });
}

export async function updateSession(req: Request, res: Response) {
  res.json({ success: true, data: await sessions.updateSession(id(req), req.body) });
}

export async function deleteSession(req: Request, res: Response) {
  await sessions.deleteSession(id(req));
  res.json({ success: true, data: { ok: true } });
}

export async function regenerateToken(req: Request, res: Response) {
  await sessions.regenerateToken(id(req));
  res.json({ success: true, data: await sessions.getSession(id(req)) });
}

export async function sessionQr(req: Request, res: Response) {
  const base = typeof req.query.base === "string" && /^https?:\/\/[^\s]+$/.test(req.query.base) ? req.query.base : undefined;
  const png = await sessions.sessionQrPng(id(req), base);
  res.type("png").send(png);
}

export async function sessionAttendance(req: Request, res: Response) {
  res.json({ success: true, data: await reports.sessionAttendance(id(req)) });
}

export async function overrideAttendance(req: Request, res: Response) {
  await reports.overrideAttendance(req.admin!, id(req), id(req, "teamId"), req.body.attendance);
  res.json({ success: true, data: { ok: true } });
}

// ---------- export ----------
function sendCsv(res: Response, file: { filename: string; csv: string }) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
  res.send(file.csv);
}

export async function exportAttendance(req: Request, res: Response) {
  const sessionId = String(req.query.sessionId ?? "");
  sendCsv(res, await reports.attendanceCsv(sessionId));
}

export async function exportProgress(_req: Request, res: Response) {
  sendCsv(res, await reports.progressCsv());
}
