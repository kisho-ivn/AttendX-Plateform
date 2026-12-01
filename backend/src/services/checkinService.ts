import { prisma } from "../lib/prisma";
import { emitCheckinUpdated } from "../lib/socket";
import type { CheckinClaims } from "../middleware/auth";
import { writeAudit } from "../utils/audit";
import { AppError, badRequest, notFound } from "../utils/errors";
import { maskName } from "../utils/phone";
import { assertOpen, publicSessionView, requireOpenSessionByToken } from "./sessionService";

const NOT_REGISTERED = new AppError(
  404,
  "PHONE_NOT_REGISTERED",
  "This number is not registered to any team. Please contact the organizers.",
);

async function findTeamByPhone(phone: string) {
  const member = await prisma.teamMember.findUnique({
    where: { phone },
    include: { team: { include: { members: { orderBy: [{ isLeader: "desc" }, { name: "asc" }] } } } },
  });
  if (!member) throw NOT_REGISTERED;
  return member.team;
}

/** Step 1: phone -> team preview (masked). Nothing is stored. */
export async function lookup(token: string, phone: string) {
  const session = await requireOpenSessionByToken(token);
  const team = await findTeamByPhone(phone);
  const leader = team.members.find((m) => m.isLeader) ?? team.members[0];
  return {
    session: publicSessionView(session),
    team: {
      name: team.name,
      projectTitle: team.projectTitle,
      leaderMasked: leader ? maskName(leader.name) : null,
      memberCount: team.members.length,
    },
  };
}

/** Step 2: user confirmed it's their team -> returns claims for the signed check-in cookie. */
export async function confirm(token: string, phone: string): Promise<CheckinClaims> {
  const session = await requireOpenSessionByToken(token);
  const team = await findTeamByPhone(phone);
  return { teamId: team.id, sessionId: session.id, phone };
}

/** Team page data (no phone numbers are returned). */
export async function getTeamForCheckin(claims: CheckinClaims) {
  const [session, team] = await Promise.all([
    prisma.attendanceSession.findUnique({ where: { id: claims.sessionId } }),
    prisma.team.findUnique({
      where: { id: claims.teamId },
      include: { members: { orderBy: [{ isLeader: "desc" }, { name: "asc" }] } },
    }),
  ]);
  if (!session || !team) throw notFound("Team or session not found. Please scan the QR code again.");

  const [existing, attendance] = await Promise.all([
    prisma.teamCheckin.findUnique({ where: { sessionId_teamId: { sessionId: session.id, teamId: team.id } } }),
    prisma.attendance.findMany({ where: { sessionId: session.id, teamId: team.id } }),
  ]);
  const statusByMember = new Map(attendance.map((a) => [a.memberId, a.status]));

  return {
    session: publicSessionView(session),
    team: {
      id: team.id,
      name: team.name,
      projectTitle: team.projectTitle,
      track: team.track,
      abstract: team.abstract,
      productDetails: team.productDetails,
      currentStage: team.currentStage,
      isFullyBuilt: team.isFullyBuilt,
      completionPercent: team.completionPercent,
      progressNote: team.progressNote,
      demoUrl: team.demoUrl,
      repoUrl: team.repoUrl,
      members: team.members.map((m) => ({
        id: m.id,
        name: m.name,
        regNo: m.regNo,
        isLeader: m.isLeader,
        status: statusByMember.get(m.id) ?? null,
      })),
    },
    alreadySubmitted: existing ? { submittedAt: existing.submittedAt, updatedAt: existing.updatedAt } : null,
  };
}

export interface SubmitInput {
  attendance: { memberId: string; status: "PRESENT" | "ABSENT" }[];
  productDetails: string | null;
  currentStage: "IDEA" | "DESIGN" | "DEVELOPMENT" | "TESTING" | "COMPLETED";
  isFullyBuilt: boolean;
  completionPercent: number;
  progressNote: string | null;
  demoUrl: string | null;
  repoUrl: string | null;
}

export async function submit(claims: CheckinClaims, input: SubmitInput) {
  const session = await prisma.attendanceSession.findUnique({ where: { id: claims.sessionId } });
  if (!session) throw notFound("Session not found. Please scan the QR code again.");
  assertOpen(session);

  const team = await prisma.team.findUnique({ where: { id: claims.teamId }, include: { members: true } });
  if (!team) throw notFound("Team not found");

  // The phone must still belong to this team (admin may have edited members meanwhile).
  if (!team.members.some((m) => m.phone === claims.phone)) {
    throw new AppError(403, "PHONE_NOT_IN_TEAM", "Your number is no longer registered to this team.");
  }

  const memberIds = new Set(team.members.map((m) => m.id));
  const submittedIds = new Set(input.attendance.map((a) => a.memberId));
  if (submittedIds.size !== input.attendance.length) throw badRequest("VALIDATION_ERROR", "Duplicate member in attendance");
  for (const id of submittedIds) {
    if (!memberIds.has(id)) throw badRequest("VALIDATION_ERROR", "Attendance contains a member who is not in your team");
  }
  if (submittedIds.size !== memberIds.size) {
    throw badRequest("VALIDATION_ERROR", "Please mark attendance for every team member");
  }

  const isFullyBuilt = input.isFullyBuilt;
  const currentStage = isFullyBuilt ? "COMPLETED" : input.currentStage;
  const completionPercent = isFullyBuilt ? 100 : input.completionPercent;

  const result = await prisma.$transaction(async (tx) => {
    const before = await tx.teamCheckin.findUnique({
      where: { sessionId_teamId: { sessionId: session.id, teamId: team.id } },
    });
    const checkin = await tx.teamCheckin.upsert({
      where: { sessionId_teamId: { sessionId: session.id, teamId: team.id } },
      create: { sessionId: session.id, teamId: team.id, submittedByPhone: claims.phone, source: "QR" },
      update: { submittedByPhone: claims.phone, source: "QR" },
    });
    const now = new Date();
    for (const a of input.attendance) {
      await tx.attendance.upsert({
        where: { sessionId_memberId: { sessionId: session.id, memberId: a.memberId } },
        create: { sessionId: session.id, teamId: team.id, memberId: a.memberId, status: a.status, markedAt: now },
        update: { status: a.status, markedAt: now },
      });
    }
    const progressBefore = {
      productDetails: team.productDetails,
      currentStage: team.currentStage,
      isFullyBuilt: team.isFullyBuilt,
      completionPercent: team.completionPercent,
      progressNote: team.progressNote,
      demoUrl: team.demoUrl,
      repoUrl: team.repoUrl,
    };
    const progressAfter = {
      productDetails: input.productDetails,
      currentStage,
      isFullyBuilt,
      completionPercent,
      progressNote: input.progressNote,
      demoUrl: input.demoUrl,
      repoUrl: input.repoUrl,
    };
    await tx.team.update({ where: { id: team.id }, data: progressAfter });
    await writeAudit(tx, {
      actorType: "TEAM",
      actorId: claims.phone,
      action: before ? "CHECKIN_UPDATED" : "CHECKIN_SUBMITTED",
      entity: "Team",
      entityId: team.id,
      before: progressBefore,
      after: { ...progressAfter, sessionId: session.id, attendance: input.attendance },
    });
    return { checkin, updated: Boolean(before) };
  });

  emitCheckinUpdated({ sessionId: session.id, teamId: team.id });

  const present = input.attendance.filter((a) => a.status === "PRESENT").length;
  return {
    updated: result.updated,
    submittedAt: result.checkin.submittedAt,
    updatedAt: result.checkin.updatedAt,
    summary: {
      teamName: team.name,
      sessionName: session.name,
      sessionType: session.type,
      present,
      total: input.attendance.length,
      currentStage,
      isFullyBuilt,
      completionPercent,
    },
  };
}
