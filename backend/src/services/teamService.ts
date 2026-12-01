import type { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { writeAudit } from "../utils/audit";
import { AppError, badRequest, conflict, notFound } from "../utils/errors";
import { normalizePhone } from "../utils/phone";

export const MAX_MEMBERS = 6;
export const MIN_MEMBERS = 5;

type Stage = "IDEA" | "DESIGN" | "DEVELOPMENT" | "TESTING" | "COMPLETED";

function sizeWarning(count: number): string | null {
  if (count < MIN_MEMBERS) return `Only ${count} member${count === 1 ? "" : "s"} (expected ${MIN_MEMBERS}–${MAX_MEMBERS})`;
  if (count > MAX_MEMBERS) return `${count} members (max ${MAX_MEMBERS})`;
  return null;
}

export async function listTeams(query: {
  q?: string;
  stage?: Stage;
  fullyBuilt?: "true" | "false";
  sessionId?: string;
  checkedIn?: "true" | "false";
  sort: "name" | "updatedAt" | "completionPercent";
  page: number;
  pageSize: number;
}) {
  const where: Prisma.TeamWhereInput = {};
  if (query.q) {
    where.OR = [
      { name: { contains: query.q, mode: "insensitive" } },
      { projectTitle: { contains: query.q, mode: "insensitive" } },
      { track: { contains: query.q, mode: "insensitive" } },
      { members: { some: { name: { contains: query.q, mode: "insensitive" } } } },
      { members: { some: { phone: { contains: query.q.replace(/^0/, "") } } } },
    ];
  }
  if (query.stage) where.currentStage = query.stage;
  if (query.fullyBuilt) where.isFullyBuilt = query.fullyBuilt === "true";
  if (query.sessionId && query.checkedIn) {
    where.checkins =
      query.checkedIn === "true" ? { some: { sessionId: query.sessionId } } : { none: { sessionId: query.sessionId } };
  }

  const orderBy: Prisma.TeamOrderByWithRelationInput =
    query.sort === "name" ? { name: "asc" } : query.sort === "updatedAt" ? { updatedAt: "desc" } : { completionPercent: "desc" };

  const [total, teams] = await Promise.all([
    prisma.team.count({ where }),
    prisma.team.findMany({
      where,
      orderBy,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        members: { select: { id: true, name: true, isLeader: true } },
        checkins: query.sessionId ? { where: { sessionId: query.sessionId }, select: { submittedAt: true, updatedAt: true } } : false,
      },
    }),
  ]);

  return {
    total,
    page: query.page,
    pageSize: query.pageSize,
    items: teams.map((t) => ({
      id: t.id,
      name: t.name,
      projectTitle: t.projectTitle,
      track: t.track,
      currentStage: t.currentStage,
      isFullyBuilt: t.isFullyBuilt,
      completionPercent: t.completionPercent,
      updatedAt: t.updatedAt,
      memberCount: t.members.length,
      leaderName: t.members.find((m) => m.isLeader)?.name ?? null,
      sizeWarning: sizeWarning(t.members.length),
      checkin: "checkins" in t && Array.isArray(t.checkins) ? (t.checkins[0] ?? null) : null,
    })),
  };
}

export async function getTeamDetail(id: string) {
  const team = await prisma.team.findUnique({
    where: { id },
    include: { members: { orderBy: [{ isLeader: "desc" }, { name: "asc" }] } },
  });
  if (!team) throw notFound("Team not found");

  const [sessions, checkins, attendance, logs] = await Promise.all([
    prisma.attendanceSession.findMany({ orderBy: [{ date: "asc" }, { createdAt: "asc" }] }),
    prisma.teamCheckin.findMany({ where: { teamId: id } }),
    prisma.attendance.findMany({ where: { teamId: id } }),
    prisma.auditLog.findMany({ where: { entity: "Team", entityId: id }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);

  const history = sessions.map((s) => {
    const checkin = checkins.find((c) => c.sessionId === s.id) ?? null;
    const rows = attendance.filter((a) => a.sessionId === s.id);
    return {
      sessionId: s.id,
      sessionName: s.name,
      type: s.type,
      date: s.date.toISOString().slice(0, 10),
      checkin,
      present: rows.filter((r) => r.status === "PRESENT").length,
      absent: rows.filter((r) => r.status === "ABSENT").length,
      statuses: Object.fromEntries(rows.map((r) => [r.memberId, r.status])),
    };
  });

  return { ...team, sizeWarning: sizeWarning(team.members.length), history, logs };
}

async function assertPhonesFree(phones: string[], exceptMemberId?: string) {
  const seen = new Set<string>();
  for (const p of phones) {
    if (seen.has(p)) throw conflict("DUPLICATE", `Phone ${p} is used twice`);
    seen.add(p);
  }
  if (phones.length === 0) return;
  const existing = await prisma.teamMember.findMany({
    where: { phone: { in: phones }, ...(exceptMemberId ? { id: { not: exceptMemberId } } : {}) },
    include: { team: { select: { name: true } } },
  });
  if (existing.length > 0) {
    const e = existing[0];
    throw conflict("DUPLICATE", `Phone ${e.phone} is already registered to ${e.name} (team "${e.team.name}")`);
  }
}

export async function createTeam(
  actorId: string,
  input: {
    name: string;
    projectTitle: string;
    track: string | null;
    abstract: string | null;
    productDetails: string | null;
    members: { name: string; phone: string; regNo: string | null; isLeader: boolean }[];
  },
) {
  if (input.members.filter((m) => m.isLeader).length > 1) throw badRequest("VALIDATION_ERROR", "Only one leader is allowed");
  await assertPhonesFree(input.members.map((m) => m.phone));
  return prisma.$transaction(async (tx) => {
    const team = await tx.team.create({
      data: {
        name: input.name,
        projectTitle: input.projectTitle,
        track: input.track,
        abstract: input.abstract,
        productDetails: input.productDetails,
        members: { create: input.members },
      },
      include: { members: true },
    });
    await writeAudit(tx, { actorType: "ADMIN", actorId, action: "TEAM_CREATED", entity: "Team", entityId: team.id, after: team });
    return team;
  });
}

export async function updateTeam(actorId: string, id: string, input: Prisma.TeamUpdateInput & { isFullyBuilt?: boolean }) {
  const before = await prisma.team.findUnique({ where: { id } });
  if (!before) throw notFound("Team not found");
  const data: Prisma.TeamUpdateInput = { ...input };
  if (input.isFullyBuilt === true) {
    data.currentStage = "COMPLETED";
    data.completionPercent = 100;
  }
  return prisma.$transaction(async (tx) => {
    const team = await tx.team.update({ where: { id }, data });
    await writeAudit(tx, { actorType: "ADMIN", actorId, action: "TEAM_UPDATED", entity: "Team", entityId: id, before, after: team });
    return team;
  });
}

export async function deleteTeam(id: string) {
  const team = await prisma.team.findUnique({ where: { id } });
  if (!team) throw notFound("Team not found");
  await prisma.team.delete({ where: { id } });
}

export async function addMember(
  actorId: string,
  teamId: string,
  input: { name: string; phone: string; regNo: string | null; isLeader: boolean },
) {
  const team = await prisma.team.findUnique({ where: { id: teamId }, include: { _count: { select: { members: true } } } });
  if (!team) throw notFound("Team not found");
  if (team._count.members >= MAX_MEMBERS) throw badRequest("TEAM_FULL", `A team can have at most ${MAX_MEMBERS} members`);
  await assertPhonesFree([input.phone]);
  return prisma.$transaction(async (tx) => {
    if (input.isLeader) await tx.teamMember.updateMany({ where: { teamId }, data: { isLeader: false } });
    const member = await tx.teamMember.create({ data: { ...input, teamId } });
    await writeAudit(tx, { actorType: "ADMIN", actorId, action: "MEMBER_ADDED", entity: "Team", entityId: teamId, after: member });
    return member;
  });
}

export async function updateMember(
  actorId: string,
  teamId: string,
  memberId: string,
  input: { name?: string; phone?: string; regNo?: string | null; isLeader?: boolean },
) {
  const before = await prisma.teamMember.findFirst({ where: { id: memberId, teamId } });
  if (!before) throw notFound("Member not found");
  if (input.phone && input.phone !== before.phone) await assertPhonesFree([input.phone], memberId);
  return prisma.$transaction(async (tx) => {
    if (input.isLeader) await tx.teamMember.updateMany({ where: { teamId, id: { not: memberId } }, data: { isLeader: false } });
    const member = await tx.teamMember.update({ where: { id: memberId }, data: input });
    await writeAudit(tx, { actorType: "ADMIN", actorId, action: "MEMBER_UPDATED", entity: "Team", entityId: teamId, before, after: member });
    return member;
  });
}

export async function deleteMember(actorId: string, teamId: string, memberId: string) {
  const before = await prisma.teamMember.findFirst({ where: { id: memberId, teamId } });
  if (!before) throw notFound("Member not found");
  await prisma.$transaction(async (tx) => {
    await tx.teamMember.delete({ where: { id: memberId } });
    await writeAudit(tx, { actorType: "ADMIN", actorId, action: "MEMBER_REMOVED", entity: "Team", entityId: teamId, before });
  });
}

// ---------------- CSV import ----------------

export interface ImportRow {
  teamName: string;
  projectTitle: string;
  track: string;
  abstract: string;
  memberName: string;
  phone: string;
  regNo: string;
  isLeader: string | boolean;
}

interface PreviewTeam {
  name: string;
  projectTitle: string;
  track: string | null;
  abstract: string | null;
  members: { name: string; phone: string; regNo: string | null; isLeader: boolean; row: number }[];
}

const truthy = (v: string | boolean) => (typeof v === "boolean" ? v : /^(true|yes|y|1|leader)$/i.test(v.trim()));

/** Validates CSV rows (row numbers are 1-based data rows; header is row 1 so data starts at 2). */
export async function previewImport(rows: ImportRow[]) {
  const errors: { row: number; message: string }[] = [];
  const teams = new Map<string, PreviewTeam>();
  const phonesInFile = new Map<string, number>();

  rows.forEach((raw, index) => {
    const row = index + 2;
    const teamName = raw.teamName.trim();
    const memberName = raw.memberName.trim();
    if (!teamName) return errors.push({ row, message: "teamName is empty" });
    if (!memberName) return errors.push({ row, message: "memberName is empty" });
    const phone = normalizePhone(raw.phone);
    if (!phone) return errors.push({ row, message: `Invalid phone "${raw.phone}"` });
    const dupRow = phonesInFile.get(phone);
    if (dupRow) return errors.push({ row, message: `Phone ${raw.phone} also appears on row ${dupRow}` });
    phonesInFile.set(phone, row);

    const key = teamName.toLowerCase();
    let team = teams.get(key);
    if (!team) {
      if (!raw.projectTitle.trim()) return errors.push({ row, message: `projectTitle is required for team "${teamName}"` });
      team = {
        name: teamName,
        projectTitle: raw.projectTitle.trim(),
        track: raw.track.trim() || null,
        abstract: raw.abstract.trim() || null,
        members: [],
      };
      teams.set(key, team);
    }
    team.members.push({ name: memberName, phone, regNo: raw.regNo.trim() || null, isLeader: truthy(raw.isLeader), row });
  });

  for (const team of teams.values()) {
    if (team.members.length > MAX_MEMBERS) {
      errors.push({ row: team.members[MAX_MEMBERS].row, message: `Team "${team.name}" has more than ${MAX_MEMBERS} members` });
    }
    const leaders = team.members.filter((m) => m.isLeader);
    if (leaders.length > 1) errors.push({ row: leaders[1].row, message: `Team "${team.name}" has more than one leader` });
    if (leaders.length === 0 && team.members[0]) team.members[0].isLeader = true;
  }

  const allPhones = [...phonesInFile.keys()];
  const teamNames = [...teams.values()].map((t) => t.name);
  const [existingMembers, existingTeams] = await Promise.all([
    allPhones.length ? prisma.teamMember.findMany({ where: { phone: { in: allPhones } }, include: { team: true } }) : [],
    teamNames.length ? prisma.team.findMany({ where: { name: { in: teamNames, mode: "insensitive" } } }) : [],
  ]);
  for (const m of existingMembers) {
    errors.push({ row: phonesInFile.get(m.phone)!, message: `Phone already registered to ${m.name} (team "${m.team.name}")` });
  }
  for (const t of existingTeams) {
    const team = teams.get(t.name.toLowerCase());
    errors.push({ row: team?.members[0]?.row ?? 0, message: `Team "${t.name}" already exists` });
  }

  errors.sort((a, b) => a.row - b.row);
  const teamList = [...teams.values()];
  return {
    teams: teamList.map((t) => ({
      ...t,
      warning: t.members.length < MIN_MEMBERS ? `Only ${t.members.length} members` : null,
    })),
    errors,
    totals: { teams: teamList.length, members: teamList.reduce((n, t) => n + t.members.length, 0) },
  };
}

export async function confirmImport(actorId: string, rows: ImportRow[]) {
  const preview = await previewImport(rows);
  if (preview.errors.length > 0) {
    throw new AppError(400, "IMPORT_HAS_ERRORS", `Fix ${preview.errors.length} error(s) in the CSV before importing`);
  }
  await prisma.$transaction(
    async (tx) => {
      for (const t of preview.teams) {
        const team = await tx.team.create({
          data: {
            name: t.name,
            projectTitle: t.projectTitle,
            track: t.track,
            abstract: t.abstract,
            members: { create: t.members.map(({ row: _row, ...m }) => m) },
          },
        });
        await writeAudit(tx, { actorType: "ADMIN", actorId, action: "TEAM_IMPORTED", entity: "Team", entityId: team.id });
      }
    },
    { timeout: 60_000 },
  );
  return preview.totals;
}
