"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { NewTeamForm } from "@/components/admin/TeamForms";
import { Alert, Badge, Button, Card, EmptyState, Input, Modal, PageLoader, Select, StageBadge } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { STAGES, STAGE_LABELS, type AdminSession, type TeamListItem } from "@/lib/types";

interface ListResponse {
  total: number;
  page: number;
  pageSize: number;
  items: TeamListItem[];
}

export default function TeamsPage() {
  const admin = useAdmin();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [stage, setStage] = useState("");
  const [fullyBuilt, setFullyBuilt] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [checkedIn, setCheckedIn] = useState("");
  const [sort, setSort] = useState("name");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListResponse | null>(null);
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  // Changing a filter always goes back to page 1.
  const withReset =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v);
      setPage(1);
    };

  useEffect(() => {
    api<AdminSession[]>("/admin/sessions")
      .then((s) => {
        setSessions(s);
        const open = s.find((x) => x.state === "OPEN") ?? s[0];
        if (open) setSessionId(open.id);
      })
      .catch(() => {});
  }, []);

  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: "20", sort });
    if (debouncedQ) params.set("q", debouncedQ);
    if (stage) params.set("stage", stage);
    if (fullyBuilt) params.set("fullyBuilt", fullyBuilt);
    if (sessionId) params.set("sessionId", sessionId);
    if (sessionId && checkedIn) params.set("checkedIn", checkedIn);
    api<ListResponse>(`/admin/teams?${params}`)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [page, sort, debouncedQ, stage, fullyBuilt, sessionId, checkedIn]);

  useEffect(load, [load]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <PageHeader
        title="Teams"
        subtitle={data ? `${data.total} team${data.total === 1 ? "" : "s"}` : undefined}
        actions={
          <>
            <a href="/api/admin/export/progress.csv" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold ring-1 ring-black/10 hover:bg-black/[0.03]">
              ⬇ Export CSV
            </a>
            {admin.role === "ADMIN" && (
              <>
                <Link href="/admin/teams/import" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold ring-1 ring-black/10 hover:bg-black/[0.03]">
                  Import CSV
                </Link>
                <Button onClick={() => setCreating(true)}>+ New team</Button>
              </>
            )}
          </>
        }
      />

      <Card className="mb-4 p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <Input className="lg:col-span-2" type="search" placeholder="Search team, project, member, phone…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          <Select value={stage} onChange={(e) => withReset(setStage)(e.target.value)} aria-label="Stage">
            <option value="">All stages</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>{STAGE_LABELS[s]}</option>
            ))}
          </Select>
          <Select value={fullyBuilt} onChange={(e) => withReset(setFullyBuilt)(e.target.value)} aria-label="Fully built">
            <option value="">Built: any</option>
            <option value="true">Fully built</option>
            <option value="false">Not fully built</option>
          </Select>
          <Select value={checkedIn} onChange={(e) => withReset(setCheckedIn)(e.target.value)} aria-label="Checked in" disabled={!sessionId}>
            <option value="">Check-in: any</option>
            <option value="true">Checked in</option>
            <option value="false">Not checked in</option>
          </Select>
          <Select value={sort} onChange={(e) => withReset(setSort)(e.target.value)} aria-label="Sort">
            <option value="name">Sort: name</option>
            <option value="updatedAt">Sort: recently updated</option>
            <option value="completionPercent">Sort: completion %</option>
          </Select>
        </div>
        {sessions.length > 0 && (
          <div className="mt-2 flex items-center gap-2 text-sm text-black/60">
            <span>Check-in status for:</span>
            <Select value={sessionId} onChange={(e) => withReset(setSessionId)(e.target.value)} className="!min-h-9 max-w-xs text-sm" aria-label="Session">
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </Select>
          </div>
        )}
      </Card>

      {error && <Alert>{error}</Alert>}
      {!data ? (
        <PageLoader />
      ) : data.items.length === 0 ? (
        <EmptyState title="No teams found">
          {admin.role === "ADMIN" ? "Add a team or import a CSV to get started." : "Try different filters."}
        </EmptyState>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-black/[0.03] text-left text-xs uppercase tracking-wide text-black/55">
                <tr>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-4 py-3">Leader</th>
                  <th className="px-4 py-3">Members</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3 text-right">Done</th>
                  <th className="px-4 py-3">Check-in</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {data.items.map((t) => (
                  <tr key={t.id} className="cursor-pointer hover:bg-brand-50/50" onClick={() => router.push(`/admin/teams/${t.id}`)}>
                    <td className="px-4 py-3">
                      <Link href={`/admin/teams/${t.id}`} className="font-semibold hover:underline" onClick={(e) => e.stopPropagation()}>
                        {t.name}
                      </Link>
                      <p className="text-xs text-black/55">{t.projectTitle}{t.track ? ` · ${t.track}` : ""}</p>
                    </td>
                    <td className="px-4 py-3">{t.leaderName ?? <span className="text-black/40">–</span>}</td>
                    <td className="px-4 py-3">
                      <span className="tabular-nums">{t.memberCount}</span>
                      {t.sizeWarning && <span className="ml-2" title={t.sizeWarning}><Badge tone="amber">⚠ {t.sizeWarning}</Badge></span>}
                    </td>
                    <td className="px-4 py-3"><StageBadge stage={t.currentStage} fullyBuilt={t.isFullyBuilt} /></td>
                    <td className="px-4 py-3 text-right tabular-nums">{t.completionPercent}%</td>
                    <td className="px-4 py-3">
                      {t.checkin ? <Badge tone="green">✓ {formatTime(t.checkin.updatedAt)}</Badge> : <Badge tone="red">Not yet</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-black/5 px-4 py-3 text-sm">
              <span className="text-black/55">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</Button>
                <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next →</Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="New team" wide>
        <NewTeamForm onCancel={() => setCreating(false)} onCreated={(id) => router.push(`/admin/teams/${id}`)} />
      </Modal>
    </>
  );
}
