"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Card, Field, Input, PageLoader } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { LookupResult, PublicSession } from "@/lib/types";
import { QrScanner } from "./QrScanner";

type Step =
  | { kind: "loading" }
  | { kind: "noToken" }
  | { kind: "blocked"; message: string }
  | { kind: "phone"; session: PublicSession }
  | { kind: "confirm"; session: PublicSession; result: LookupResult };

export function CheckinStart() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("s");
  const { t } = useI18n();

  // Step is stored per token, so a new token (after scanning) starts from "loading" without a synchronous reset.
  const [stored, setStored] = useState<{ token: string; step: Step } | null>(null);
  const step: Step = !token ? { kind: "noToken" } : stored?.token === token ? stored.step : { kind: "loading" };
  const setStep = (next: Step) => token && setStored({ token, step: next });
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const done = (next: Step) => active && setStored({ token, step: next });
    api<PublicSession>(`/public/sessions/${encodeURIComponent(token)}`)
      .then((session) => {
        if (session.state === "OPEN") done({ kind: "phone", session });
        else if (session.state === "NOT_STARTED")
          done({ kind: "blocked", message: `Check-in opens at ${formatTime(session.startsAt)}.` });
        else done({ kind: "blocked", message: "This check-in session is closed." });
      })
      .catch((err) => done({ kind: "blocked", message: errorMessage(err) }));
    return () => {
      active = false;
    };
  }, [token]);

  function handleScan(text: string) {
    setScanning(false);
    try {
      const url = new URL(text);
      const s = url.searchParams.get("s");
      if (!s) throw new Error();
      router.replace(`/checkin?s=${encodeURIComponent(s)}`);
    } catch {
      setError(t("notAttendxQr"));
    }
  }

  async function lookup(e: FormEvent) {
    e.preventDefault();
    if (step.kind !== "phone" || !token) return;
    setError(null);
    setBusy(true);
    try {
      const result = await api<LookupResult>("/public/checkin/lookup", { method: "POST", body: { token, phone } });
      setStep({ kind: "confirm", session: step.session, result });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!token) return;
    setError(null);
    setBusy(true);
    try {
      await api("/public/checkin/confirm", { method: "POST", body: { token, phone } });
      router.push("/checkin/team");
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError && err.code === "SESSION_CLOSED") setStep({ kind: "blocked", message: err.message });
      setBusy(false);
    }
  }

  if (step.kind === "loading") return <PageLoader label={t("checkingQr")} />;

  if (step.kind === "noToken" || step.kind === "blocked") {
    return (
      <div className="space-y-4">
        {step.kind === "blocked" && <Alert tone="error">{step.message}</Alert>}
        <Card className="text-center">
          <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-3xl" aria-hidden>
            ▦
          </div>
          <h1 className="text-xl font-bold">{t("scanTitle")}</h1>
          <p className="mt-2 text-sm text-black/60">{t("scanHelp")}</p>
          <div className="mt-5 space-y-3">
            {scanning ? (
              <>
                <QrScanner onResult={handleScan} />
                <Button variant="secondary" size="lg" onClick={() => setScanning(false)}>
                  {t("closeScanner")}
                </Button>
              </>
            ) : (
              <Button size="lg" onClick={() => { setError(null); setScanning(true); }}>
                {t("openScanner")}
              </Button>
            )}
          </div>
          {error && <div className="mt-3"><Alert>{error}</Alert></div>}
        </Card>
      </div>
    );
  }

  const session = step.session;
  return (
    <div className="space-y-4">
      <SessionBanner session={session} />

      {step.kind === "phone" && (
        <Card>
          <form onSubmit={lookup} className="space-y-4" noValidate>
            <h1 className="text-xl font-bold">{t("phoneTitle")}</h1>
            <Field label="" hint={t("phoneHelp")} error={error}>
              <Input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                autoFocus
                placeholder="07X XXX XXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="text-lg tracking-wide"
                aria-label={t("phoneTitle")}
              />
            </Field>
            <Button type="submit" size="lg" loading={busy} disabled={phone.trim().length < 9}>
              {t("continue")}
            </Button>
          </form>
        </Card>
      )}

      {step.kind === "confirm" && (
        <Card>
          <h1 className="text-xl font-bold">{t("isThisYourTeam")}</h1>
          <div className="mt-4 rounded-xl bg-brand-50 p-4">
            <p className="text-lg font-bold text-brand-700">{step.result.team.name}</p>
            <p className="mt-0.5 text-sm">{step.result.team.projectTitle}</p>
            <p className="mt-3 text-sm text-black/65">
              {t("leader")}: <span className="font-semibold">{step.result.team.leaderMasked ?? "–"}</span> · {t("members")}:{" "}
              <span className="font-semibold">{step.result.team.memberCount}</span>
            </p>
          </div>
          {error && <div className="mt-3"><Alert>{error}</Alert></div>}
          <div className="mt-5 space-y-2">
            <Button size="lg" onClick={confirm} loading={busy}>
              {t("yesMyTeam")}
            </Button>
            <Button
              size="lg"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setError(null);
                setStep({ kind: "phone", session });
              }}
            >
              {t("notMyTeam")}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}

export function SessionBanner({ session }: { session: PublicSession }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-white">
      <div className="min-w-0">
        <p className="truncate font-semibold">{session.name}</p>
        <p className="text-xs text-white/70">{formatDate(session.date)}</p>
      </div>
      <span className="shrink-0 rounded-full bg-accent px-3 py-1 text-xs font-bold text-ink">
        {session.type === "FIRST" ? t("firstSession") : t("secondSession")}
      </span>
    </div>
  );
}
