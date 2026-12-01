"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { Alert, Badge, Button, Card, Field, Input, Modal, PageLoader, Select, useFeedback } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import type { AdminUser, Role } from "@/lib/types";

export default function UsersPage() {
  const admin = useAdmin();
  const { toast, confirm } = useFeedback();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    api<AdminUser[]>("/admin/users").then(setUsers).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);

  if (admin.role !== "ADMIN") return <Alert>Only admins can manage staff.</Alert>;

  async function remove(u: AdminUser) {
    const ok = await confirm({ title: "Remove staff account?", body: `${u.name} (${u.email}) will no longer be able to log in.`, confirmLabel: "Remove", danger: true });
    if (!ok) return;
    try {
      await api(`/admin/users/${u.id}`, { method: "DELETE" });
      toast("Account removed");
      load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Staff accounts"
        subtitle="Admins can change everything. Volunteers can view and mark attendance manually."
        actions={<Button onClick={() => setAdding(true)}>+ Add staff</Button>}
      />
      {error && <Alert>{error}</Alert>}
      {!users ? (
        <PageLoader />
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-black/5">
            {users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <div>
                  <p className="font-semibold">{u.name} {u.id === admin.id && <span className="text-xs font-normal text-black/50">(you)</span>}</p>
                  <p className="text-sm text-black/55">{u.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={u.role === "ADMIN" ? "blue" : "gray"}>{u.role === "ADMIN" ? "Admin" : "Volunteer"}</Badge>
                  {u.id !== admin.id && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(u)}>Remove</Button>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Modal open={adding} onClose={() => setAdding(false)} title="Add staff account">
        <AddUserForm
          onCancel={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            toast("Account created");
            load();
          }}
        />
      </Modal>
    </>
  );
}

function AddUserForm({ onSaved, onCancel }: { onSaved: () => void; onCancel: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("VOLUNTEER");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/admin/users", { method: "POST", body: { name, email, password, role } });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Name"><Input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Password" hint="At least 8 characters. Share it with them privately.">
        <Input type="text" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Field label="Role">
        <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="VOLUNTEER">Volunteer</option>
          <option value="ADMIN">Admin</option>
        </Select>
      </Field>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={busy}>Create</Button>
      </div>
    </form>
  );
}
