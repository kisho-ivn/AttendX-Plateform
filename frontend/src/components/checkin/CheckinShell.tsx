"use client";

import type { ReactNode } from "react";
import { I18nProvider, useI18n } from "@/lib/i18n";

function Header() {
  const { lang, setLang, t } = useI18n();
  return (
    <header className="sticky top-0 z-10 border-b border-black/5 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-black text-white">X</span>
          <span className="font-bold leading-tight">{t("appName")}</span>
        </div>
        <div className="flex rounded-lg bg-black/5 p-0.5 text-sm font-semibold" role="group" aria-label="Language">
          {(["en", "ta"] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              aria-pressed={lang === l}
              className={`min-h-9 rounded-md px-3 ${lang === l ? "bg-white shadow-sm" : "text-black/55"}`}
            >
              {l === "en" ? "EN" : "தமிழ்"}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}

export function CheckinShell({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <Header />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 py-5">{children}</main>
    </I18nProvider>
  );
}
