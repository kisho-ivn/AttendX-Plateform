"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { fromLocalInput, toLocalInput } from "@/lib/format";
import type { AdminSession, SessionType } from "@/lib/types";

const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

export function SessionForm({ session, onSaved, onCancel }: { session?: AdminSession; onSaved: (s: AdminSession) => void; onCancel: () => void }) {
  const [name, setName] = useState(session?.name ?? "");
  const [type, setType] = useState<SessionType>(session?.type ?? "FIRST");
  const [date, setDate] = useState(session?.date ?? today());
  const [startsAt, setStartsAt] = useState(toLocalInput(session?.startsAt ?? null));
  const [endsAt, setEndsAt] = useState(toLocalInput(session?.endsAt ?? null));
  const [isActive, setIsActive] = useState(session?.isActive ?? true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = { name, type, date, startsAt: fromLocalInput(startsAt), endsAt: fromLocalInput(endsAt), isActive };
      const saved = session
        ? await api<AdminSession>(`/admin/sessions/${session.id}`, { method: "PATCH", body })
        : await api<AdminSession>("/admin/sessions", { method: "POST", body });
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Session name *">
        <Input required placeholder="Buildathon Day 1 – Morning" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Session type">
          <Select value={type} onChange={(e) => setType(e.target.value as SessionType)}>
            <option value="FIRST">First Session</option>
            <option value="SECOND">Second Session</option>
          </Select>
        </Field>
        <Field label="Date">
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Opens at (optional)" hint="Sri Lanka time. Empty = open now">
          <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        </Field>
        <Field label="Closes at (optional)" hint="Empty = stays open until you close it">
          <Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        Active (teams can check in)
      </label>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={busy}>{session ? "Save" : "Create session"}</Button>
      </div>
    </form>
  );
}

export function SessionStateBadge({ state }: { state: AdminSession["state"] }) {
  const map = {
    OPEN: ["bg-brand-100 text-brand-700", "● Open"],
    INACTIVE: ["bg-black/5 text-black/60", "Closed"],
    NOT_STARTED: ["bg-sky-100 text-sky-800", "Not started"],
    ENDED: ["bg-black/5 text-black/60", "Ended"],
  } as const;
  const [cls, label] = map[state];
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>;
}
