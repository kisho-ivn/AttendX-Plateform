"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/admin/AdminShell";
import { SessionStateBadge } from "@/components/admin/SessionForm";
import { Alert, Badge, Button, Card, Input, Modal, PageLoader, StatusPill, useFeedback } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";
import type { AttendanceRow, AttendanceStatus, SessionState, SessionType } from "@/lib/types";
import { LiveDot, useLiveUpdates } from "@/lib/useLiveUpdates";

interface AttendanceResponse {
  session: { id: string; name: string; type: SessionType; date: string; state: SessionState };
  rows: AttendanceRow[];
}

export default function SessionAttendancePage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useFeedback();
  const [data, setData] = useState<AttendanceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "missing" | "in">("all");
  const [q, setQ] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [override, setOverride] = useState<AttendanceRow | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);

  const load = useCallback(() => {
    api<AttendanceResponse>(`/admin/sessions/${id}/attendance`)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id]);
  useEffect(load, [load]);

  const live = useLiveUpdates((p) => {
    if (p.sessionId !== id) return;
    setHighlight(p.teamId);
    setTimeout(() => setHighlight(null), 3000);
    load();
  });

  if (error && !data) return <Alert>{error}</Alert>;
  if (!data) return <PageLoader />;

  const checkedIn = data.rows.filter((r) => r.checkin).length;
  const present = data.rows.reduce((n, r) => n + r.present, 0);
  const absent = data.rows.reduce((n, r) => n + r.absent, 0);
  const needle = q.trim().toLowerCase();
  const rows = data.rows.filter(
    (r) =>
      (filter === "all" || (filter === "missing" ? !r.checkin : !!r.checkin)) &&
      (!needle || r.teamName.toLowerCase().includes(needle) || r.members.some((m) => m.name.toLowerCase().includes(needle))),
  );

  const toggleRow = (teamId: string) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (next.has(teamId)) next.delete(teamId);
      else next.add(teamId);
      return next;
    });

  return (
    <>
      <Link href={`/admin/sessions/${id}`} className="mb-3 inline-block text-sm font-semibold text-black/55 hover:text-black">← Session & QR</Link>
      <PageHeader
        title={`Attendance · ${data.session.name}`}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <SessionStateBadge state={data.session.state} />
            {data.session.type === "FIRST" ? "First Session" : "Second Session"} · {formatDate(data.session.date)}
            <LiveDot connected={live} />
          </span>
        }
        actions={
          <a href={`/api/admin/export/attendance.csv?sessionId=${id}`} className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold ring-1 ring-black/10 hover:bg-black/[0.03]">
            ⬇ Export CSV
          </a>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-3">
        <Card className="p-4"><p className="text-xs font-semibold uppercase text-black/50">Teams in</p><p className="text-2xl font-bold tabular-nums">{checkedIn}/{data.rows.length}</p></Card>
        <Card className="p-4"><p className="text-xs font-semibold uppercase text-black/50">Present</p><p className="text-2xl font-bold tabular-nums text-brand-700">{present}</p></Card>
        <Card className="p-4"><p className="text-xs font-semibold uppercase text-black/50">Absent</p><p className="text-2xl font-bold tabular-nums text-red-600">{absent}</p></Card>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl bg-black/5 p-1 text-sm font-semibold">
          {([["all", "All"], ["missing", `Not checked in (${data.rows.length - checkedIn})`], ["in", `Checked in (${checkedIn})`]] as const).map(([k, label]) => (
            <button key={k} onClick={() => setFilter(k)} className={`min-h-9 rounded-lg px-3 ${filter === k ? "bg-white shadow-sm" : "text-black/55"}`}>
              {label}
            </button>
          ))}
        </div>
        <Input type="search" placeholder="Search team or member" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" aria-label="Search" />
      </div>

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-black/[0.03] text-left text-xs uppercase tracking-wide text-black/55">
              <tr>
                <th className="px-4 py-3">Team</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Present</th>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {rows.map((r) => (
                <Fragment key={r.teamId}>
                  <tr className={`${!r.checkin ? "bg-red-50/60" : ""} ${highlight === r.teamId ? "bg-brand-100 transition-colors" : ""}`}>
                    <td className="px-4 py-3">
                      <button onClick={() => toggleRow(r.teamId)} className="text-left font-semibold hover:underline" aria-expanded={expanded.has(r.teamId)}>
                        {expanded.has(r.teamId) ? "▾" : "▸"} {r.teamName}
                      </button>
                      <p className="pl-4 text-xs text-black/55">{r.projectTitle}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {r.checkin ? <Badge tone="green">Checked in</Badge> : <Badge tone="red">Not checked in</Badge>}
                        {r.checkin?.source === "ADMIN" && <Badge tone="blue">by staff</Badge>}
                        {r.missedFirstSession && <Badge tone="amber">⚠ missed 1st session</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{r.checkin ? `${r.present}/${r.members.length}` : "–"}</td>
                    <td className="px-4 py-3 tabular-nums">{formatTime(r.checkin?.updatedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="secondary" onClick={() => setOverride(r)}>Mark manually</Button>
                    </td>
                  </tr>
                  {expanded.has(r.teamId) && (
                    <tr className="bg-black/[0.015]">
                      <td colSpan={5} className="px-4 py-3">
                        <ul className="grid gap-x-6 gap-y-1 pl-4 sm:grid-cols-2 lg:grid-cols-3">
                          {r.members.map((m) => (
                            <li key={m.id} className="flex items-center justify-between gap-2">
                              <span className="truncate">{m.name}{m.isLeader && " ★"}</span>
                              <StatusPill status={m.status} />
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-black/50">No teams match.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!override} onClose={() => setOverride(null)} title={`Mark attendance · ${override?.teamName ?? ""}`}>
        {override && (
          <OverrideForm
            sessionId={id}
            row={override}
            onCancel={() => setOverride(null)}
            onSaved={() => {
              setOverride(null);
              toast("Attendance saved");
              load();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function OverrideForm({ sessionId, row, onSaved, onCancel }: { sessionId: string; row: AttendanceRow; onSaved: () => void; onCancel: () => void }) {
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>(
    Object.fromEntries(row.members.map((m) => [m.id, m.status ?? "PRESENT"])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/sessions/${sessionId}/teams/${row.teamId}/attendance`, {
        method: "PUT",
        body: { attendance: Object.entries(statuses).map(([memberId, status]) => ({ memberId, status })) },
      });
      onSaved();
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-black/60">For teams that can&apos;t use the QR (no phone, no data). This is recorded as marked by staff.</p>
      <ul className="space-y-2">
        {row.members.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.03] p-2 pl-3">
            <span className="font-medium">{m.name}{m.isLeader && " ★"}</span>
            <div className="flex rounded-lg bg-white p-0.5 ring-1 ring-black/10">
              {(["PRESENT", "ABSENT"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setStatuses((x) => ({ ...x, [m.id]: s }))}
                  aria-pressed={statuses[m.id] === s}
                  className={`min-h-9 rounded-md px-3 text-sm font-semibold ${statuses[m.id] === s ? (s === "PRESENT" ? "bg-brand-600 text-white" : "bg-red-600 text-white") : "text-black/50"}`}
                >
                  {s === "PRESENT" ? "Present" : "Absent"}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button onClick={save} loading={busy}>Save attendance</Button>
      </div>
    </div>
  );
}
