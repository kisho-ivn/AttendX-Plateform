"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, Field, Input, Textarea } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import type { TeamMember } from "@/lib/types";

interface MemberDraft {
  name: string;
  phone: string;
  regNo: string;
  isLeader: boolean;
}

const emptyMember = (isLeader = false): MemberDraft => ({ name: "", phone: "", regNo: "", isLeader });

/** Create a team together with its members. */
export function NewTeamForm({ onCreated, onCancel }: { onCreated: (id: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [track, setTrack] = useState("");
  const [abstract, setAbstract] = useState("");
  const [members, setMembers] = useState<MemberDraft[]>([emptyMember(true), emptyMember(), emptyMember(), emptyMember(), emptyMember()]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const setMember = (i: number, patch: Partial<MemberDraft>) =>
    setMembers((ms) =>
      ms.map((m, j) => (j === i ? { ...m, ...patch } : patch.isLeader ? { ...m, isLeader: false } : m)),
    );

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const filled = members.filter((m) => m.name.trim() || m.phone.trim());
      const team = await api<{ id: string }>("/admin/teams", {
        method: "POST",
        body: { name, projectTitle, track, abstract, members: filled },
      });
      onCreated(team.id);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Team name *">
          <Input required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Track">
          <Input placeholder="IoT, Web, AI/ML…" value={track} onChange={(e) => setTrack(e.target.value)} />
        </Field>
      </div>
      <Field label="Project title *">
        <Input required value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} />
      </Field>
      <Field label="Abstract">
        <Textarea rows={4} value={abstract} onChange={(e) => setAbstract(e.target.value)} />
      </Field>

      <div>
        <p className="mb-2 text-sm font-semibold">Members (5–6). Leave a row empty to skip it.</p>
        <div className="space-y-2">
          {members.map((m, i) => (
            <div key={i} className="grid grid-cols-12 items-center gap-2">
              <Input className="col-span-12 sm:col-span-4" placeholder={`Member ${i + 1} name`} value={m.name} onChange={(e) => setMember(i, { name: e.target.value })} />
              <Input className="col-span-6 sm:col-span-3" type="tel" placeholder="07X XXX XXXX" value={m.phone} onChange={(e) => setMember(i, { phone: e.target.value })} />
              <Input className="col-span-6 sm:col-span-3" placeholder="Reg no" value={m.regNo} onChange={(e) => setMember(i, { regNo: e.target.value })} />
              <label className="col-span-12 flex items-center gap-2 text-sm sm:col-span-2">
                <input type="radio" name="leader" className="h-4 w-4 accent-brand-600" checked={m.isLeader} onChange={() => setMember(i, { isLeader: true })} />
                Leader
              </label>
            </div>
          ))}
        </div>
        {members.length < 6 && (
          <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setMembers((ms) => [...ms, emptyMember()])}>
            + Add 6th member
          </Button>
        )}
      </div>

      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          Create team
        </Button>
      </div>
    </form>
  );
}

/** Add or edit one member of an existing team. */
export function MemberForm({
  teamId,
  member,
  onSaved,
  onCancel,
}: {
  teamId: string;
  member: TeamMember | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(member?.name ?? "");
  const [phone, setPhone] = useState(member ? `0${member.phone.slice(3)}` : "");
  const [regNo, setRegNo] = useState(member?.regNo ?? "");
  const [isLeader, setIsLeader] = useState(member?.isLeader ?? false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = { name, phone, regNo, isLeader };
      if (member) await api(`/admin/teams/${teamId}/members/${member.id}`, { method: "PATCH", body });
      else await api(`/admin/teams/${teamId}/members`, { method: "POST", body });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Name *">
        <Input required value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Phone *" hint="Sri Lankan mobile, e.g. 0771234567">
          <Input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </Field>
        <Field label="Reg no">
          <Input value={regNo} onChange={(e) => setRegNo(e.target.value)} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={isLeader} onChange={(e) => setIsLeader(e.target.checked)} />
        Team leader
      </label>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          {member ? "Save" : "Add member"}
        </Button>
      </div>
    </form>
  );
}
