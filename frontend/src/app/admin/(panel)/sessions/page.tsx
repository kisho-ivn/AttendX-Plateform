"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { SessionForm, SessionStateBadge } from "@/components/admin/SessionForm";
import { Alert, Badge, Button, Card, EmptyState, Modal, PageLoader, useFeedback } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";
import type { AdminSession } from "@/lib/types";

export default function SessionsPage() {
  const admin = useAdmin();
  const router = useRouter();
  const { toast, confirm } = useFeedback();
  const [sessions, setSessions] = useState<AdminSession[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const canEdit = admin.role === "ADMIN";

  const load = useCallback(() => {
    api<AdminSession[]>("/admin/sessions").then(setSessions).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);

  async function toggle(s: AdminSession) {
    try {
      await api(`/admin/sessions/${s.id}`, { method: "PATCH", body: { isActive: !s.isActive } });
      toast(s.isActive ? "Session closed" : "Session opened");
      load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  async function remove(s: AdminSession) {
    const ok = await confirm({ title: "Delete session?", body: `Delete "${s.name}" and all its attendance records? This cannot be undone.`, confirmLabel: "Delete", danger: true });
    if (!ok) return;
    try {
      await api(`/admin/sessions/${s.id}`, { method: "DELETE" });
      toast("Session deleted");
      load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Sessions & QR codes"
        subtitle="Each session has its own QR code. Teams scan it to check in."
        actions={canEdit && <Button onClick={() => setCreating(true)}>+ New session</Button>}
      />
      {error && <Alert>{error}</Alert>}
      {!sessions ? (
        <PageLoader />
      ) : sessions.length === 0 ? (
        <EmptyState title="No sessions yet">Create a First Session to get a QR code.</EmptyState>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {sessions.map((s) => (
            <Card key={s.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-bold">{s.name}</h2>
                    <SessionStateBadge state={s.state} />
                  </div>
                  <p className="mt-1 text-sm text-black/60">
                    <Badge tone={s.type === "FIRST" ? "blue" : "amber"}>{s.type === "FIRST" ? "First Session" : "Second Session"}</Badge>{" "}
                    {formatDate(s.date)}
                    {(s.startsAt || s.endsAt) && ` · ${formatTime(s.startsAt)}–${formatTime(s.endsAt)}`}
                  </p>
                </div>
                <p className="shrink-0 text-right">
                  <span className="block text-2xl font-bold tabular-nums">{s.checkinCount ?? 0}</span>
                  <span className="text-xs text-black/50">teams in</span>
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/admin/sessions/${s.id}`} className="inline-flex min-h-9 items-center rounded-xl bg-brand-600 px-3 text-sm font-semibold text-white hover:bg-brand-700">
                  ▦ Show QR
                </Link>
                <Link href={`/admin/sessions/${s.id}/attendance`} className="inline-flex min-h-9 items-center rounded-xl bg-white px-3 text-sm font-semibold ring-1 ring-black/10 hover:bg-black/[0.03]">
                  Attendance
                </Link>
                {canEdit && (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => toggle(s)}>{s.isActive ? "Close" : "Open"}</Button>
                    <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(s)}>Delete</Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="New session">
        <SessionForm onCancel={() => setCreating(false)} onSaved={(s) => router.push(`/admin/sessions/${s.id}`)} />
      </Modal>
    </>
  );
}
