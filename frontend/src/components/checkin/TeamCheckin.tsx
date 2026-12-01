"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Button, Card, Field, Input, PageLoader, Select, Textarea } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { useI18n, type DictKey } from "@/lib/i18n";
import { STAGES, type AttendanceStatus, type CheckinTeamResponse, type Stage, type SubmitResult } from "@/lib/types";
import { SessionBanner } from "./CheckinStart";

interface FormState {
  attendance: Record<string, AttendanceStatus>;
  productDetails: string;
  currentStage: Stage;
  isFullyBuilt: boolean;
  completionPercent: number;
  progressNote: string;
  demoUrl: string;
  repoUrl: string;
}

const isUrl = (v: string) => !v.trim() || /^https?:\/\/\S+$/i.test(v.trim());

export function TeamCheckin() {
  const router = useRouter();
  const { t } = useI18n();
  const [data, setData] = useState<CheckinTeamResponse | null>(null);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [step, setStep] = useState<"form" | "review">("form");
  const [abstractOpen, setAbstractOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    api<CheckinTeamResponse>("/public/checkin/team")
      .then((res) => {
        setData(res);
        const { team } = res;
        setForm({
          attendance: Object.fromEntries(team.members.map((m) => [m.id, m.status ?? "PRESENT"])),
          productDetails: team.productDetails ?? "",
          currentStage: team.currentStage,
          isFullyBuilt: team.isFullyBuilt,
          completionPercent: team.completionPercent,
          progressNote: team.progressNote ?? "",
          demoUrl: team.demoUrl ?? "",
          repoUrl: team.repoUrl ?? "",
        });
      })
      .catch((err) => setLoadError(err instanceof ApiError ? err : new ApiError(errorMessage(err), "UNKNOWN", 0)));
  }, []);

  if (loadError) {
    return (
      <Card className="space-y-4 text-center">
        <Alert>{loadError.status === 401 ? t("sessionExpired") : loadError.message}</Alert>
        <Link href="/checkin" className="inline-block font-semibold text-brand-700 underline">
          {t("scanTitle")}
        </Link>
      </Card>
    );
  }
  if (!data || !form) return <PageLoader label={t("loading")} />;

  const { team, session } = data;
  const presentCount = Object.values(form.attendance).filter((s) => s === "PRESENT").length;
  const urlErrors = { demoUrl: !isUrl(form.demoUrl), repoUrl: !isUrl(form.repoUrl) };
  const canReview = !urlErrors.demoUrl && !urlErrors.repoUrl;
  const update = (patch: Partial<FormState>) => setForm((f) => (f ? { ...f, ...patch } : f));

  async function submit() {
    if (!form) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await api<SubmitResult>("/public/checkin/submit", {
        method: "POST",
        body: {
          attendance: Object.entries(form.attendance).map(([memberId, status]) => ({ memberId, status })),
          productDetails: form.productDetails,
          currentStage: form.currentStage,
          isFullyBuilt: form.isFullyBuilt,
          completionPercent: form.completionPercent,
          progressNote: form.progressNote,
          demoUrl: form.demoUrl,
          repoUrl: form.repoUrl,
        },
      });
      router.push(`/checkin/success${res.updated ? "?updated=1" : ""}`);
    } catch (err) {
      // Form data stays in state so the user can simply retry.
      setSubmitError(errorMessage(err));
      setSubmitting(false);
    }
  }

  const stageLabel = (s: Stage) => t(`stage_${s}` as DictKey);

  if (step === "review") {
    return (
      <div className="space-y-4">
        <SessionBanner session={session} />
        <Card className="space-y-4">
          <h1 className="text-xl font-bold">{t("reviewTitle")}</h1>
          <div>
            <p className="text-sm text-black/55">{t("project")}</p>
            <p className="font-semibold">{team.name} · {team.projectTitle}</p>
          </div>
          <div>
            <p className="mb-1 text-sm text-black/55">
              {t("attendance")} — {presentCount}/{team.members.length} {t("presentCount")}
            </p>
            <ul className="divide-y divide-black/5 rounded-xl ring-1 ring-black/10">
              {team.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>{m.name}</span>
                  <span className={form.attendance[m.id] === "PRESENT" ? "font-semibold text-brand-700" : "font-semibold text-red-600"}>
                    {form.attendance[m.id] === "PRESENT" ? t("present") : t("absent")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-black/55">{t("currentStage")}</dt>
              <dd className="font-semibold">{stageLabel(form.currentStage)}</dd>
            </div>
            <div>
              <dt className="text-black/55">{t("completion")}</dt>
              <dd className="font-semibold">{form.completionPercent}%</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-black/55">{t("fullyBuilt")}</dt>
              <dd className="font-semibold">{form.isFullyBuilt ? "✓ Yes" : "✗ No"}</dd>
            </div>
            {form.progressNote.trim() && (
              <div className="col-span-2">
                <dt className="text-black/55">{t("progressNote")}</dt>
                <dd className="whitespace-pre-wrap">{form.progressNote}</dd>
              </div>
            )}
          </dl>
          {submitError && (
            <Alert action={<Button size="sm" variant="secondary" onClick={submit} loading={submitting}>{t("retry")}</Button>}>
              {submitError}
            </Alert>
          )}
          <div className="space-y-2">
            <Button size="lg" onClick={submit} loading={submitting}>
              {submitting ? t("submitting") : t("submit")}
            </Button>
            <Button size="lg" variant="secondary" onClick={() => setStep("form")} disabled={submitting}>
              {t("edit")}
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24">
      <SessionBanner session={session} />
      {session.state !== "OPEN" && <Alert>This check-in session is closed.</Alert>}
      {data.alreadySubmitted && (
        <Alert tone="info">
          {t("alreadySubmitted")} ({t("updatedAt")} {formatTime(data.alreadySubmitted.updatedAt)})
        </Alert>
      )}

      {/* Team info (read-only) */}
      <Card>
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">{team.track ?? t("project")}</p>
        <h1 className="mt-1 text-2xl font-bold leading-tight">{team.name}</h1>
        <p className="mt-0.5 text-black/70">{team.projectTitle}</p>
        <div className="mt-4 border-t border-black/5 pt-3">
          <p className="text-sm font-semibold">{t("abstract")}</p>
          {team.abstract ? (
            <>
              <p className={`mt-1 whitespace-pre-wrap text-sm text-black/70 ${abstractOpen ? "" : "line-clamp-3"}`}>{team.abstract}</p>
              {team.abstract.length > 160 && (
                <button onClick={() => setAbstractOpen((o) => !o)} className="mt-1 text-sm font-semibold text-brand-700">
                  {abstractOpen ? t("showLess") : t("showMore")}
                </button>
              )}
            </>
          ) : (
            <p className="mt-1 text-sm text-black/50">{t("noAbstract")}</p>
          )}
        </div>
      </Card>

      {/* Attendance */}
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">{t("attendance")}</h2>
          <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-bold text-brand-700">
            {presentCount} / {team.members.length} {t("presentCount")}
          </span>
        </div>
        <ul className="space-y-2">
          {team.members.map((m) => {
            const status = form.attendance[m.id];
            return (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.03] p-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{m.name}</p>
                  <p className="flex items-center gap-1.5 text-xs text-black/50">
                    {m.isLeader && <span className="rounded bg-accent/30 px-1.5 py-0.5 text-[10px] font-bold uppercase text-ink">{t("leader")}</span>}
                    {m.regNo}
                  </p>
                </div>
                <div className="flex shrink-0 rounded-xl bg-white p-1 ring-1 ring-black/10" role="radiogroup" aria-label={m.name}>
                  {(["PRESENT", "ABSENT"] as const).map((s) => (
                    <button
                      key={s}
                      role="radio"
                      aria-checked={status === s}
                      onClick={() => update({ attendance: { ...form.attendance, [m.id]: s } })}
                      className={`min-h-11 min-w-[4.5rem] rounded-lg px-2 text-sm font-bold transition ${
                        status === s ? (s === "PRESENT" ? "bg-brand-600 text-white" : "bg-red-600 text-white") : "text-black/50"
                      }`}
                    >
                      {s === "PRESENT" ? t("present") : t("absent")}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Project status */}
      <Card className="space-y-5">
        <h2 className="text-lg font-bold">{t("projectStatus")}</h2>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-brand-50 p-4">
          <input
            type="checkbox"
            className="mt-0.5 h-6 w-6 accent-brand-600"
            checked={form.isFullyBuilt}
            onChange={(e) =>
              update(
                e.target.checked
                  ? { isFullyBuilt: true, currentStage: "COMPLETED", completionPercent: 100 }
                  : { isFullyBuilt: false, currentStage: form.currentStage === "COMPLETED" ? "TESTING" : form.currentStage, completionPercent: Math.min(form.completionPercent, 90) },
              )
            }
          />
          <span>
            <span className="block font-semibold">{t("fullyBuilt")}</span>
            <span className="text-xs text-black/60">{t("fullyBuiltHelp")}</span>
          </span>
        </label>

        <Field label={t("currentStage")}>
          <Select
            value={form.currentStage}
            disabled={form.isFullyBuilt}
            onChange={(e) => update({ currentStage: e.target.value as Stage })}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {stageLabel(s)}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={`${t("completion")}: ${form.completionPercent}%`}>
          <input
            type="range"
            min={0}
            max={100}
            step={10}
            value={form.completionPercent}
            disabled={form.isFullyBuilt}
            onChange={(e) => update({ completionPercent: Number(e.target.value) })}
            className="h-11 w-full accent-brand-600"
          />
        </Field>

        <Field label={t("productDetails")}>
          <Textarea
            rows={3}
            maxLength={3000}
            placeholder={t("productDetailsHint")}
            value={form.productDetails}
            onChange={(e) => update({ productDetails: e.target.value })}
          />
        </Field>

        <Field label={t("progressNote")} hint={`${form.progressNote.length}/500`}>
          <Textarea rows={3} maxLength={500} value={form.progressNote} onChange={(e) => update({ progressNote: e.target.value })} />
        </Field>

        <Field label={t("demoUrl")} error={urlErrors.demoUrl ? "https://…" : null}>
          <Input type="url" inputMode="url" placeholder="https://" value={form.demoUrl} onChange={(e) => update({ demoUrl: e.target.value })} />
        </Field>
        <Field label={t("repoUrl")} error={urlErrors.repoUrl ? "https://…" : null}>
          <Input type="url" inputMode="url" placeholder="https://github.com/…" value={form.repoUrl} onChange={(e) => update({ repoUrl: e.target.value })} />
        </Field>
      </Card>

      <div className="fixed inset-x-0 bottom-0 border-t border-black/5 bg-paper/95 p-3 backdrop-blur">
        <div className="mx-auto max-w-xl">
          <Button size="lg" disabled={!canReview || session.state !== "OPEN"} onClick={() => { setStep("review"); window.scrollTo(0, 0); }}>
            {t("review")} → ({presentCount}/{team.members.length} {t("presentCount")})
          </Button>
        </div>
      </div>
    </div>
  );
}
