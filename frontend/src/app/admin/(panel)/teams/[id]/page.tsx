"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { MemberForm } from "@/components/admin/TeamForms";
import { Alert, Badge, Button, Card, Field, Input, Modal, PageLoader, Select, StageBadge, StatusPill, Textarea, useFeedback } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatDateTime, formatPhone } from "@/lib/format";
import { STAGES, STAGE_LABELS, type Stage, type TeamDetail, type TeamMember } from "@/lib/types";

const ACTION_LABELS: Record<string, string> = {
  TEAM_CREATED: "Team created",
  TEAM_UPDATED: "Team details edited",
  TEAM_IMPORTED: "Imported from CSV",
  MEMBER_ADDED: "Member added",
  MEMBER_UPDATED: "Member edited",
  MEMBER_REMOVED: "Member removed",
  CHECKIN_SUBMITTED: "Checked in via QR",
  CHECKIN_UPDATED: "Check-in updated via QR",
  ATTENDANCE_OVERRIDE: "Attendance marked by staff",
};

export default function TeamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const admin = useAdmin();
  const { toast, confirm } = useFeedback();
  const canEdit = admin.role === "ADMIN";

  const [team, setTeam] = useState<TeamDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [memberModal, setMemberModal] = useState<{ member: TeamMember | null } | null>(null);

  const load = useCallback(() => {
    api<TeamDetail>(`/admin/teams/${id}`)
      .then((t) => {
        setTeam(t);
        setError(null);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [id]);
  useEffect(load, [load]);

  async function removeMember(m: TeamMember) {
    const ok = await confirm({ title: "Remove member?", body: `Remove ${m.name} from ${team?.name}? Their attendance records will be deleted too.`, confirmLabel: "Remove", danger: true });
    if (!ok) return;
    try {
      await api(`/admin/teams/${id}/members/${m.id}`, { method: "DELETE" });
      toast("Member removed");
      load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  async function deleteTeam() {
    const ok = await confirm({ title: "Delete team?", body: `This permanently deletes "${team?.name}", its members and all attendance. This cannot be undone.`, confirmLabel: "Delete team", danger: true });
    if (!ok) return;
    try {
      await api(`/admin/teams/${id}`, { method: "DELETE" });
      toast("Team deleted");
      router.replace("/admin/teams");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  if (error && !team) return <Alert>{error}</Alert>;
  if (!team) return <PageLoader />;

  return (
    <>
      <Link href="/admin/teams" className="mb-3 inline-block text-sm font-semibold text-black/55 hover:text-black">← All teams</Link>
      <PageHeader
        title={team.name}
        subtitle={<span>{team.projectTitle}{team.track ? ` · ${team.track}` : ""}</span>}
        actions={
          canEdit && (
            <>
              <Button variant="secondary" onClick={() => setEditing(true)}>Edit details</Button>
              <Button variant="danger" onClick={deleteTeam}>Delete</Button>
            </>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <div className="flex flex-wrap items-center gap-3">
              <StageBadge stage={team.currentStage} />
              {team.isFullyBuilt ? <Badge tone="green">✓ Fully built</Badge> : <Badge>Not fully built</Badge>}
              <span className="text-sm font-semibold tabular-nums">{team.completionPercent}% complete</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/5">
              <div className="h-full rounded-full bg-brand-600" style={{ width: `${team.completionPercent}%` }} />
            </div>
            <dl className="mt-5 space-y-4 text-sm">
              <div>
                <dt className="font-semibold">Abstract</dt>
                <dd className="mt-1 whitespace-pre-wrap text-black/70">{team.abstract || <span className="text-black/40">Not submitted</span>}</dd>
              </div>
              <div>
                <dt className="font-semibold">Product details</dt>
                <dd className="mt-1 whitespace-pre-wrap text-black/70">{team.productDetails || <span className="text-black/40">–</span>}</dd>
              </div>
              <div>
                <dt className="font-semibold">Done / pending</dt>
                <dd className="mt-1 whitespace-pre-wrap text-black/70">{team.progressNote || <span className="text-black/40">–</span>}</dd>
              </div>
              <div className="flex flex-wrap gap-4">
                {team.demoUrl && <a href={team.demoUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline">Demo ↗</a>}
                {team.repoUrl && <a href={team.repoUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline">Repository ↗</a>}
              </div>
            </dl>
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">Members ({team.members.length}/6)</h2>
              {canEdit && team.members.length < 6 && (
                <Button size="sm" onClick={() => setMemberModal({ member: null })}>+ Add member</Button>
              )}
            </div>
            {team.sizeWarning && <div className="mb-3"><Alert tone="warn">⚠ {team.sizeWarning}</Alert></div>}
            <ul className="divide-y divide-black/5">
              {team.members.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-semibold">
                      {m.name} {m.isLeader && <Badge tone="amber">Leader</Badge>}
                    </p>
                    <p className="text-xs text-black/55">
                      {formatPhone(m.phone)}{m.regNo ? ` · ${m.regNo}` : ""}
                    </p>
                  </div>
                  {canEdit && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setMemberModal({ member: m })}>Edit</Button>
                      <Button size="sm" variant="ghost" className="text-red-600" onClick={() => removeMember(m)}>Remove</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <h2 className="mb-3 font-bold">Attendance history</h2>
            {team.history.length === 0 ? (
              <p className="text-sm text-black/50">No sessions yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-black/50">
                    <tr>
                      <th className="py-2 pr-3">Session</th>
                      {team.members.map((m) => (
                        <th key={m.id} className="px-1 py-2 font-medium normal-case" title={m.name}>{m.name.split(" ")[0]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {team.history.map((h) => (
                      <tr key={h.sessionId}>
                        <td className="py-2 pr-3">
                          <Link href={`/admin/sessions/${h.sessionId}/attendance`} className="font-semibold hover:underline">{h.sessionName}</Link>
                          <p className="text-xs text-black/50">
                            {formatDate(h.date)} · {h.checkin ? `${h.present}/${team.members.length} present` : "not checked in"}
                            {h.checkin?.source === "ADMIN" && " · by staff"}
                          </p>
                        </td>
                        {team.members.map((m) => (
                          <td key={m.id} className="px-1 py-2"><StatusPill status={h.statuses[m.id] ?? null} /></td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <Card className="h-fit">
          <h2 className="mb-3 font-bold">Change log</h2>
          {team.logs.length === 0 ? (
            <p className="text-sm text-black/50">No changes yet.</p>
          ) : (
            <ol className="space-y-3 text-sm">
              {team.logs.map((l) => (
                <li key={l.id} className="border-l-2 border-brand-100 pl-3">
                  <p className="font-medium">{ACTION_LABELS[l.action] ?? l.action}</p>
                  <p className="text-xs text-black/50">
                    {formatDateTime(l.createdAt)} · {l.actorType === "TEAM" ? formatPhone(l.actorId) : l.actorId}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit team" wide>
        <EditTeamForm
          team={team}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            toast("Team saved");
            load();
          }}
        />
      </Modal>

      <Modal open={!!memberModal} onClose={() => setMemberModal(null)} title={memberModal?.member ? "Edit member" : "Add member"}>
        {memberModal && (
          <MemberForm
            teamId={team.id}
            member={memberModal.member}
            onCancel={() => setMemberModal(null)}
            onSaved={() => {
              setMemberModal(null);
              toast("Member saved");
              load();
            }}
          />
        )}
      </Modal>
    </>
  );
}

function EditTeamForm({ team, onSaved, onCancel }: { team: TeamDetail; onSaved: () => void; onCancel: () => void }) {
  const [f, setF] = useState({
    name: team.name,
    projectTitle: team.projectTitle,
    track: team.track ?? "",
    abstract: team.abstract ?? "",
    productDetails: team.productDetails ?? "",
    currentStage: team.currentStage,
    isFullyBuilt: team.isFullyBuilt,
    completionPercent: team.completionPercent,
    progressNote: team.progressNote ?? "",
    demoUrl: team.demoUrl ?? "",
    repoUrl: team.repoUrl ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/teams/${team.id}`, { method: "PATCH", body: f });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Team name"><Input required value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Track"><Input value={f.track} onChange={(e) => set({ track: e.target.value })} /></Field>
      </div>
      <Field label="Project title"><Input required value={f.projectTitle} onChange={(e) => set({ projectTitle: e.target.value })} /></Field>
      <Field label="Abstract"><Textarea rows={5} value={f.abstract} onChange={(e) => set({ abstract: e.target.value })} /></Field>
      <Field label="Product details"><Textarea rows={3} value={f.productDetails} onChange={(e) => set({ productDetails: e.target.value })} /></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Stage">
          <Select value={f.currentStage} disabled={f.isFullyBuilt} onChange={(e) => set({ currentStage: e.target.value as Stage })}>
            {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
          </Select>
        </Field>
        <Field label={`Completion: ${f.completionPercent}%`}>
          <input type="range" min={0} max={100} step={10} className="h-11 w-full accent-brand-600" disabled={f.isFullyBuilt} value={f.completionPercent} onChange={(e) => set({ completionPercent: Number(e.target.value) })} />
        </Field>
        <label className="flex items-center gap-2 pt-6 text-sm font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={f.isFullyBuilt} onChange={(e) => set(e.target.checked ? { isFullyBuilt: true, currentStage: "COMPLETED", completionPercent: 100 } : { isFullyBuilt: false })} />
          Fully built
        </label>
      </div>
      <Field label="Done / pending"><Textarea rows={2} maxLength={500} value={f.progressNote} onChange={(e) => set({ progressNote: e.target.value })} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Demo URL"><Input type="url" value={f.demoUrl} onChange={(e) => set({ demoUrl: e.target.value })} /></Field>
        <Field label="Repo URL"><Input type="url" value={f.repoUrl} onChange={(e) => set({ repoUrl: e.target.value })} /></Field>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={busy}>Save</Button>
      </div>
    </form>
  );
}
