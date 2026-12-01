import { prisma } from "../lib/prisma";
import { emitCheckinUpdated } from "../lib/socket";
import { writeAudit } from "../utils/audit";
import { badRequest, notFound } from "../utils/errors";
import { toCsv } from "../utils/csv";
import { getSessionState } from "./sessionService";

const STAGES = ["IDEA", "DESIGN", "DEVELOPMENT", "TESTING", "COMPLETED"] as const;

export async function dashboard(sessionId?: string) {
  const session = sessionId
    ? await prisma.attendanceSession.findUnique({ where: { id: sessionId } })
    : await prisma.attendanceSession.findFirst({ orderBy: [{ isActive: "desc" }, { date: "desc" }, { createdAt: "desc" }] });

  const [totalTeams, totalMembers, fullyBuilt, stageGroups] = await Promise.all([
    prisma.team.count(),
    prisma.teamMember.count(),
    prisma.team.count({ where: { isFullyBuilt: true } }),
    prisma.team.groupBy({ by: ["currentStage"], _count: { _all: true } }),
  ]);
  const stageDistribution = STAGES.map((stage) => ({
    stage,
    count: stageGroups.find((g) => g.currentStage === stage)?._count._all ?? 0,
  }));

  if (!session) {
    return {
      session: null,
      totals: { totalTeams, totalMembers, checkedIn: 0, notCheckedIn: totalTeams, present: 0, absent: 0, attendancePercent: 0, fullyBuilt },
      stageDistribution,
      checkinsOverTime: [],
    };
  }

  const [checkins, present, absent] = await Promise.all([
    prisma.teamCheckin.findMany({ where: { sessionId: session.id }, select: { submittedAt: true }, orderBy: { submittedAt: "asc" } }),
    prisma.attendance.count({ where: { sessionId: session.id, status: "PRESENT" } }),
    prisma.attendance.count({ where: { sessionId: session.id, status: "ABSENT" } }),
  ]);

  // Bucket check-ins into 15-minute slots (cumulative).
  const buckets = new Map<number, number>();
  for (const c of checkins) {
    const slot = Math.floor(c.submittedAt.getTime() / 900_000) * 900_000;
    buckets.set(slot, (buckets.get(slot) ?? 0) + 1);
  }
  let running = 0;
  const checkinsOverTime = [...buckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([slot, count]) => {
      running += count;
      return { time: new Date(slot).toISOString(), count, cumulative: running };
    });

  return {
    session: {
      id: session.id,
      name: session.name,
      type: session.type,
      date: session.date.toISOString().slice(0, 10),
      state: getSessionState(session),
    },
    totals: {
      totalTeams,
      totalMembers,
      checkedIn: checkins.length,
      notCheckedIn: totalTeams - checkins.length,
      present,
      absent,
      attendancePercent: totalMembers ? Math.round((present / totalMembers) * 100) : 0,
      fullyBuilt,
    },
    stageDistribution,
    checkinsOverTime,
  };
}

export async function sessionAttendance(sessionId: string) {
  const session = await prisma.attendanceSession.findUnique({ where: { id: sessionId } });
  if (!session) throw notFound("Session not found");

  const [teams, checkins, attendance, firstCheckins] = await Promise.all([
    prisma.team.findMany({
      orderBy: { name: "asc" },
      include: { members: { orderBy: [{ isLeader: "desc" }, { name: "asc" }], select: { id: true, name: true, regNo: true, isLeader: true } } },
    }),
    prisma.teamCheckin.findMany({ where: { sessionId } }),
    prisma.attendance.findMany({ where: { sessionId } }),
    session.type === "SECOND"
      ? prisma.teamCheckin.findMany({ where: { session: { type: "FIRST", date: session.date } }, select: { teamId: true } })
      : Promise.resolve([] as { teamId: string }[]),
  ]);

  const checkinByTeam = new Map(checkins.map((c) => [c.teamId, c]));
  const statusByMember = new Map(attendance.map((a) => [a.memberId, a.status]));
  const firstSet = new Set(firstCheckins.map((c) => c.teamId));

  const rows = teams.map((t) => {
    const checkin = checkinByTeam.get(t.id) ?? null;
    const members = t.members.map((m) => ({ ...m, status: statusByMember.get(m.id) ?? null }));
    return {
      teamId: t.id,
      teamName: t.name,
      projectTitle: t.projectTitle,
      checkin: checkin ? { submittedAt: checkin.submittedAt, updatedAt: checkin.updatedAt, source: checkin.source } : null,
      present: members.filter((m) => m.status === "PRESENT").length,
      absent: members.filter((m) => m.status === "ABSENT").length,
      members,
      missedFirstSession: session.type === "SECOND" && checkin !== null && !firstSet.has(t.id),
    };
  });

  // Not-checked-in teams first so organizers can chase them.
  rows.sort((a, b) => Number(a.checkin !== null) - Number(b.checkin !== null) || a.teamName.localeCompare(b.teamName));

  return {
    session: { id: session.id, name: session.name, type: session.type, date: session.date.toISOString().slice(0, 10), state: getSessionState(session) },
    rows,
  };
}

export async function overrideAttendance(
  actor: { sub: string; email: string },
  sessionId: string,
  teamId: string,
  attendance: { memberId: string; status: "PRESENT" | "ABSENT" }[],
) {
  const [session, team] = await Promise.all([
    prisma.attendanceSession.findUnique({ where: { id: sessionId } }),
    prisma.team.findUnique({ where: { id: teamId }, include: { members: { select: { id: true } } } }),
  ]);
  if (!session) throw notFound("Session not found");
  if (!team) throw notFound("Team not found");
  const memberIds = new Set(team.members.map((m) => m.id));
  if (attendance.some((a) => !memberIds.has(a.memberId))) throw badRequest("VALIDATION_ERROR", "Member is not in this team");

  await prisma.$transaction(async (tx) => {
    await tx.teamCheckin.upsert({
      where: { sessionId_teamId: { sessionId, teamId } },
      create: { sessionId, teamId, source: "ADMIN" },
      update: { source: "ADMIN" },
    });
    const now = new Date();
    for (const a of attendance) {
      await tx.attendance.upsert({
        where: { sessionId_memberId: { sessionId, memberId: a.memberId } },
        create: { sessionId, teamId, memberId: a.memberId, status: a.status, markedAt: now },
        update: { status: a.status, markedAt: now },
      });
    }
    await writeAudit(tx, {
      actorType: "ADMIN",
      actorId: actor.email,
      action: "ATTENDANCE_OVERRIDE",
      entity: "Team",
      entityId: teamId,
      after: { sessionId, attendance },
    });
  });
  emitCheckinUpdated({ sessionId, teamId });
}

export async function attendanceCsv(sessionId: string): Promise<{ filename: string; csv: string }> {
  const data = await sessionAttendance(sessionId);
  const rows: unknown[][] = [];
  for (const t of data.rows) {
    for (const m of t.members) {
      rows.push([
        data.session.name,
        data.session.type,
        data.session.date,
        t.teamName,
        t.projectTitle,
        m.name,
        m.regNo ?? "",
        m.isLeader ? "Yes" : "No",
        m.status ?? "NOT MARKED",
        t.checkin ? t.checkin.updatedAt : "",
        t.checkin?.source ?? "",
      ]);
    }
  }
  const csv = toCsv(
    ["Session", "Type", "Date", "Team", "Project", "Member", "Reg No", "Leader", "Status", "Checked in at", "Source"],
    rows,
  );
  return { filename: `attendance-${data.session.date}-${data.session.type.toLowerCase()}.csv`, csv };
}

export async function progressCsv(): Promise<{ filename: string; csv: string }> {
  const teams = await prisma.team.findMany({ orderBy: { name: "asc" }, include: { members: true } });
  const csv = toCsv(
    ["Team", "Project", "Track", "Leader", "Members", "Stage", "Fully built", "Completion %", "Progress note", "Demo URL", "Repo URL", "Updated at"],
    teams.map((t) => [
      t.name,
      t.projectTitle,
      t.track ?? "",
      t.members.find((m) => m.isLeader)?.name ?? "",
      t.members.length,
      t.currentStage,
      t.isFullyBuilt ? "Yes" : "No",
      t.completionPercent,
      t.progressNote ?? "",
      t.demoUrl ?? "",
      t.repoUrl ?? "",
      t.updatedAt,
    ]),
  );
  return { filename: `project-progress-${new Date().toISOString().slice(0, 10)}.csv`, csv };
}
