"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { PageHeader } from "@/components/admin/AdminShell";
import { Alert, Badge, Card, EmptyState, PageLoader, Select } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";
import { STAGE_LABELS, type AdminSession, type Dashboard } from "@/lib/types";
import { LiveDot, useLiveUpdates } from "@/lib/useLiveUpdates";

const BRAND = "#0b8259";
const ABSENT = "#c53030";
const GRID = "rgba(0,0,0,0.06)";
const AXIS = { fontSize: 12, fill: "rgba(0,0,0,0.55)" };

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-black/50">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-black/50">{sub}</p>}
    </Card>
  );
}

export default function DashboardPage() {
  const [sessions, setSessions] = useState<AdminSession[] | null>(null);
  const [sessionId, setSessionId] = useState<string>("");
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Dashboard>(`/admin/dashboard${sessionId ? `?sessionId=${sessionId}` : ""}`)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [sessionId]);

  useEffect(() => {
    api<AdminSession[]>("/admin/sessions").then(setSessions).catch(() => setSessions([]));
  }, []);
  useEffect(load, [load]);

  const live = useLiveUpdates(load);

  if (error && !data) return <Alert>{error}</Alert>;
  if (!data || !sessions) return <PageLoader />;

  const { totals } = data;
  const marked = totals.present + totals.absent;
  const presentShare = marked ? Math.round((totals.present / marked) * 100) : 0;
  const stageData = data.stageDistribution.map((s) => ({ stage: STAGE_LABELS[s.stage], teams: s.count }));
  const timeData = data.checkinsOverTime.map((p) => ({ time: formatTime(p.time), teams: p.cumulative }));

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={
          <span className="flex items-center gap-3">
            {data.session ? `${data.session.name} · ${formatDate(data.session.date)}` : "No session yet"}
            <LiveDot connected={live} />
          </span>
        }
        actions={
          sessions.length > 0 && (
            <Select
              aria-label="Session"
              value={sessionId || data.session?.id || ""}
              onChange={(e) => setSessionId(e.target.value)}
              className="min-w-56"
            >
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.type === "FIRST" ? "1st" : "2nd"}) {s.state === "OPEN" ? "• open" : ""}
                </option>
              ))}
            </Select>
          )
        }
      />

      {!data.session && (
        <div className="mb-6">
          <EmptyState title="Create a session to start check-in">
            <Link href="/admin/sessions" className="font-semibold text-brand-700 underline">
              Go to Sessions & QR
            </Link>
          </EmptyState>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Teams checked in" value={`${totals.checkedIn}/${totals.totalTeams}`} sub={`${totals.notCheckedIn} not yet`} />
        <Stat label="Members present" value={totals.present} sub={`${totals.absent} absent · ${totals.totalMembers} registered`} />
        <Stat label="Attendance" value={`${totals.attendancePercent}%`} sub="present ÷ all registered members" />
        <Stat label="Fully built" value={totals.fullyBuilt} sub={`of ${totals.totalTeams} projects`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="font-bold">Present vs absent</h2>
          <p className="text-xs text-black/50">Members marked in this session</p>
          {marked === 0 ? (
            <p className="mt-8 text-sm text-black/50">No attendance marked yet.</p>
          ) : (
            <div className="mt-6">
              <div className="flex h-6 w-full gap-0.5 overflow-hidden rounded-md" role="img" aria-label={`${totals.present} present, ${totals.absent} absent`}>
                <div style={{ width: `${presentShare}%`, background: BRAND }} title={`Present: ${totals.present}`} />
                <div style={{ width: `${100 - presentShare}%`, background: ABSENT }} title={`Absent: ${totals.absent}`} />
              </div>
              <div className="mt-3 flex justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm" style={{ background: BRAND }} /> Present <b className="tabular-nums">{totals.present}</b> ({presentShare}%)
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm" style={{ background: ABSENT }} /> Absent <b className="tabular-nums">{totals.absent}</b>
                </span>
              </div>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="font-bold">Project stages</h2>
          <p className="text-xs text-black/50">Number of teams at each stage (all teams)</p>
          <div className="mt-3 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageData} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="stage" tick={AXIS} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: "rgba(0,0,0,0.04)" }} />
                <Bar dataKey="teams" name="Teams" fill={BRAND} radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold">Check-ins over time</h2>
            <p className="text-xs text-black/50">Teams checked in so far (15-minute steps)</p>
          </div>
          {data.session && <Badge tone={data.session.state === "OPEN" ? "green" : "gray"}>{data.session.state === "OPEN" ? "Session open" : "Session closed"}</Badge>}
        </div>
        {timeData.length === 0 ? (
          <p className="py-10 text-center text-sm text-black/50">No check-ins yet.</p>
        ) : (
          <div className="mt-3 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeData} margin={{ top: 8, right: 16, bottom: 0, left: -20 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="time" tick={AXIS} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
                <Tooltip />
                <Line type="monotone" dataKey="teams" name="Teams checked in" stroke={BRAND} strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {data.session && (
          <>
            <Link href={`/admin/sessions/${data.session.id}/attendance`} className="rounded-lg bg-white px-3 py-2 font-semibold ring-1 ring-black/10 hover:bg-black/[0.03]">
              View attendance →
            </Link>
            <a href={`/api/admin/export/attendance.csv?sessionId=${data.session.id}`} className="rounded-lg bg-white px-3 py-2 font-semibold ring-1 ring-black/10 hover:bg-black/[0.03]">
              ⬇ Attendance CSV
            </a>
          </>
        )}
        <a href="/api/admin/export/progress.csv" className="rounded-lg bg-white px-3 py-2 font-semibold ring-1 ring-black/10 hover:bg-black/[0.03]">
          ⬇ Project progress CSV
        </a>
      </div>
    </>
  );
}
