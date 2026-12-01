"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { Alert, Badge, Button, Card, useFeedback } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatPhone } from "@/lib/format";

const COLUMNS = ["teamName", "projectTitle", "track", "abstract", "memberName", "phone", "regNo", "isLeader"] as const;
type Row = Record<(typeof COLUMNS)[number], string>;

interface Preview {
  teams: { name: string; projectTitle: string; track: string | null; members: { name: string; phone: string; regNo: string | null; isLeader: boolean; row: number }[]; warning: string | null }[];
  errors: { row: number; message: string }[];
  totals: { teams: number; members: number };
}

const TEMPLATE = [
  COLUMNS.join(","),
  'Team Nova,Smart Paddy Monitor,IoT,"ESP32 sensors that alert farmers by SMS",Kabeshan,0771234567,HND/IT/001,yes',
  "Team Nova,,,,Nimal Perera,0771234568,HND/IT/002,",
  "Team Nova,,,,Tharsika S.,0771234569,HND/IT/003,",
].join("\r\n");

export default function ImportTeamsPage() {
  const admin = useAdmin();
  const router = useRouter();
  const { toast } = useFeedback();
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (admin.role !== "ADMIN") return <Alert>Only admins can import teams.</Alert>;

  function downloadTemplate() {
    const blob = new Blob(["﻿" + TEMPLATE], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "attendx-teams-template.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function onFile(file: File) {
    setError(null);
    setPreview(null);
    setRows(null);
    setFileName(file.name);
    setBusy(true);
    try {
      const Papa = (await import("papaparse")).default;
      const text = await file.text();
      const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
        header: true,
        skipEmptyLines: "greedy",
        transformHeader: (h) => h.trim(),
      });
      const missing = COLUMNS.filter((c) => !parsed.meta.fields?.includes(c) && ["teamName", "memberName", "phone"].includes(c));
      if (missing.length) throw new Error(`Missing column(s): ${missing.join(", ")}. Download the template to see the format.`);

      // Team-level columns only need to be on the first row of each team; fill them down.
      const firstByTeam = new Map<string, Record<string, string>>();
      const data: Row[] = parsed.data.map((r) => {
        const key = (r.teamName ?? "").trim().toLowerCase();
        const first = firstByTeam.get(key) ?? r;
        if (!firstByTeam.has(key)) firstByTeam.set(key, r);
        const pick = (c: (typeof COLUMNS)[number]) => (r[c] ?? "").trim();
        return {
          teamName: pick("teamName"),
          projectTitle: pick("projectTitle") || (first.projectTitle ?? "").trim(),
          track: pick("track") || (first.track ?? "").trim(),
          abstract: pick("abstract") || (first.abstract ?? "").trim(),
          memberName: pick("memberName"),
          phone: pick("phone"),
          regNo: pick("regNo"),
          isLeader: pick("isLeader"),
        };
      });
      setRows(data);
      setPreview(await api<Preview>("/admin/teams/import", { method: "POST", body: { rows: data } }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function confirmImport() {
    if (!rows) return;
    setBusy(true);
    try {
      const totals = await api<{ teams: number; members: number }>("/admin/teams/import/confirm", { method: "POST", body: { rows } });
      toast(`Imported ${totals.teams} teams and ${totals.members} members`);
      router.push("/admin/teams");
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <>
      <Link href="/admin/teams" className="mb-3 inline-block text-sm font-semibold text-black/55 hover:text-black">← All teams</Link>
      <PageHeader
        title="Import teams from CSV"
        subtitle="One row per member. Nothing is saved until you confirm."
        actions={<Button variant="secondary" onClick={downloadTemplate}>⬇ Download template</Button>}
      />

      <Card>
        <p className="text-sm text-black/65">
          Columns: <code className="rounded bg-black/5 px-1">{COLUMNS.join(", ")}</code>. Project title, track and abstract only need to be on the first row of each team.
          Phones are Sri Lankan mobiles (07XXXXXXXX). Mark the leader with <code className="rounded bg-black/5 px-1">yes</code>; if none is marked, the first member becomes leader.
        </p>
        <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-black/15 px-6 py-10 text-center hover:border-brand-500 hover:bg-brand-50/40">
          <span className="font-semibold">{fileName ?? "Choose a CSV file"}</span>
          <span className="mt-1 text-xs text-black/50">Excel: File → Save As → CSV UTF-8</span>
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        </label>
      </Card>

      {error && <div className="mt-4"><Alert>{error}</Alert></div>}
      {busy && !preview && <p className="mt-4 text-sm text-black/60">Checking file…</p>}

      {preview && (
        <div className="mt-4 space-y-4">
          {preview.errors.length > 0 ? (
            <Card>
              <h2 className="font-bold text-red-700">{preview.errors.length} problem{preview.errors.length === 1 ? "" : "s"} — fix the CSV and upload again</h2>
              <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto text-sm">
                {preview.errors.map((e, i) => (
                  <li key={i}>
                    <span className="font-mono text-black/50">Row {e.row}:</span> {e.message}
                  </li>
                ))}
              </ul>
            </Card>
          ) : (
            <Alert tone="success" action={<Button onClick={confirmImport} loading={busy}>Import {preview.totals.teams} teams</Button>}>
              Looks good: {preview.totals.teams} teams, {preview.totals.members} members.
            </Alert>
          )}

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {preview.teams.map((t) => (
              <Card key={t.name} className="p-4">
                <p className="font-bold">{t.name}</p>
                <p className="text-xs text-black/55">{t.projectTitle}{t.track ? ` · ${t.track}` : ""}</p>
                {t.warning && <div className="mt-2"><Badge tone="amber">⚠ {t.warning}</Badge></div>}
                <ul className="mt-2 space-y-0.5 text-sm">
                  {t.members.map((m) => (
                    <li key={m.row} className="flex justify-between gap-2">
                      <span className="truncate">{m.name} {m.isLeader && <Badge tone="amber">Leader</Badge>}</span>
                      <span className="shrink-0 text-xs text-black/50">{formatPhone(m.phone)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
