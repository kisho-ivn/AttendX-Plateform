"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, PageLoader } from "@/components/ui";
import { api } from "@/lib/api";
import { formatTime } from "@/lib/format";
import { useI18n, type DictKey } from "@/lib/i18n";
import type { CheckinTeamResponse } from "@/lib/types";

export function CheckinSuccess() {
  const params = useSearchParams();
  const router = useRouter();
  const updated = params.get("updated") === "1";
  const { t } = useI18n();
  const [data, setData] = useState<CheckinTeamResponse | null>(null);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    api<CheckinTeamResponse>("/public/checkin/team").then(setData).catch(() => setExpired(true));
  }, []);

  async function finish() {
    await api("/public/checkin/exit", { method: "POST" }).catch(() => {});
    router.replace("/checkin");
  }

  if (expired) {
    return (
      <Card className="text-center">
        <p className="text-4xl">✓</p>
        <h1 className="mt-2 text-xl font-bold">{t("successTitle")}</h1>
        <Link href="/checkin" className="mt-4 inline-block font-semibold text-brand-700 underline">
          {t("done")}
        </Link>
      </Card>
    );
  }
  if (!data) return <PageLoader label={t("loading")} />;

  const { team, session, alreadySubmitted } = data;
  const present = team.members.filter((m) => m.status === "PRESENT").length;

  return (
    <div className="space-y-4">
      <Card className="text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-brand-600 text-4xl font-bold text-white">✓</div>
        <h1 className="mt-4 text-2xl font-bold">{updated ? t("updatedTitle") : t("successTitle")}</h1>
        <p className="mt-1 text-black/60">
          {team.name} · {session.name}
        </p>
        {alreadySubmitted && (
          <p className="mt-1 text-sm text-black/50">
            {updated ? t("updatedAt") : t("submittedAt")} {formatTime(alreadySubmitted.updatedAt)}
          </p>
        )}
      </Card>

      <Card>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-black/55">{t("attendance")}</dt>
            <dd className="text-2xl font-bold text-brand-700">
              {present}/{team.members.length}
            </dd>
          </div>
          <div>
            <dt className="text-black/55">{t("completion")}</dt>
            <dd className="text-2xl font-bold">{team.completionPercent}%</dd>
          </div>
          <div>
            <dt className="text-black/55">{t("currentStage")}</dt>
            <dd className="font-semibold">{t(`stage_${team.currentStage}` as DictKey)}</dd>
          </div>
          <div>
            <dt className="text-black/55">{t("fullyBuilt")}</dt>
            <dd className="font-semibold">{team.isFullyBuilt ? "✓" : "✗"}</dd>
          </div>
        </dl>
        <ul className="mt-4 divide-y divide-black/5 border-t border-black/5 text-sm">
          {team.members.map((m) => (
            <li key={m.id} className="flex justify-between py-2">
              <span>{m.name}</span>
              <span className={m.status === "PRESENT" ? "font-semibold text-brand-700" : "font-semibold text-red-600"}>
                {m.status === "PRESENT" ? t("present") : t("absent")}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="space-y-2">
        <Button size="lg" onClick={finish}>
          {t("done")}
        </Button>
        <Button size="lg" variant="secondary" onClick={() => router.push("/checkin/team")}>
          {t("fixMistake")}
        </Button>
      </div>
    </div>
  );
}
