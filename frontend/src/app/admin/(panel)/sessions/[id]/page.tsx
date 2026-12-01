"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PageHeader, useAdmin } from "@/components/admin/AdminShell";
import { SessionForm, SessionStateBadge } from "@/components/admin/SessionForm";
import { Alert, Button, Card, Field, Input, Modal, PageLoader, useFeedback } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";
import type { AdminSession } from "@/lib/types";

// Admin pages only render in the browser (AdminShell waits for /me), so window is available.
function defaultBaseUrl(): string {
  if (typeof window === "undefined") return process.env.NEXT_PUBLIC_APP_URL ?? "";
  return (process.env.NEXT_PUBLIC_APP_URL || window.location.origin).replace(/\/$/, "");
}

export default function SessionQrPage() {
  const { id } = useParams<{ id: string }>();
  const admin = useAdmin();
  const { toast, confirm } = useFeedback();
  const canEdit = admin.role === "ADMIN";

  const [session, setSession] = useState<AdminSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [baseUrl, setBaseUrl] = useState(defaultBaseUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    api<AdminSession>(`/admin/sessions/${id}`).then(setSession).catch((e) => setError(errorMessage(e)));
  }, [id]);
  useEffect(load, [load]);

  const checkinUrl = session && baseUrl ? `${baseUrl.replace(/\/$/, "")}/checkin?s=${encodeURIComponent(session.token)}` : "";

  useEffect(() => {
    if (!checkinUrl) return;
    let active = true;
    import("qrcode").then((QR) =>
      QR.toDataURL(checkinUrl, { width: 900, margin: 2, errorCorrectionLevel: "M" }).then((url) => active && setQrDataUrl(url)),
    );
    return () => {
      active = false;
    };
  }, [checkinUrl]);

  async function regenerate() {
    const ok = await confirm({
      title: "Regenerate QR code?",
      body: "The current QR code stops working immediately. Anyone who has it will see 'Invalid QR code'. Use this if the QR was leaked.",
      confirmLabel: "Regenerate",
      danger: true,
    });
    if (!ok) return;
    try {
      setSession(await api<AdminSession>(`/admin/sessions/${id}/regenerate-token`, { method: "POST" }));
      toast("New QR code generated");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  async function toggle() {
    if (!session) return;
    try {
      await api(`/admin/sessions/${id}`, { method: "PATCH", body: { isActive: !session.isActive } });
      toast(session.isActive ? "Session closed" : "Session opened");
      load();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  function fullscreen() {
    stageRef.current?.requestFullscreen?.().catch(() => toast("Fullscreen not available", "error"));
  }

  function download() {
    if (!qrDataUrl || !session) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `qr-${session.name.replace(/[^\w-]+/g, "-").toLowerCase()}.png`;
    a.click();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(checkinUrl);
      toast("Link copied");
    } catch {
      toast("Copy failed — select the link and copy it manually", "error");
    }
  }

  if (error) return <Alert>{error}</Alert>;
  if (!session) return <PageLoader />;

  const isLocalhost = /\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(baseUrl);

  return (
    <>
      <Link href="/admin/sessions" className="mb-3 inline-block text-sm font-semibold text-black/55 hover:text-black">← All sessions</Link>
      <PageHeader
        title={session.name}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <SessionStateBadge state={session.state} />
            {session.type === "FIRST" ? "First Session" : "Second Session"} · {formatDate(session.date)}
            {(session.startsAt || session.endsAt) && ` · ${formatTime(session.startsAt)}–${formatTime(session.endsAt)}`}
          </span>
        }
        actions={
          <>
            <Link href={`/admin/sessions/${id}/attendance`} className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold ring-1 ring-black/10 hover:bg-black/[0.03]">
              Attendance →
            </Link>
            {canEdit && (
              <>
                <Button variant="secondary" onClick={() => setEditing(true)}>Edit</Button>
                <Button variant={session.isActive ? "danger" : "primary"} onClick={toggle}>
                  {session.isActive ? "Close session" : "Open session"}
                </Button>
              </>
            )}
          </>
        }
      />

      {session.state !== "OPEN" && (
        <div className="mb-4">
          <Alert tone="warn">
            {session.state === "NOT_STARTED"
              ? `Check-in opens at ${formatTime(session.startsAt)}. Teams who scan now will be told to wait.`
              : "This session is closed. Teams who scan this QR will see 'session closed'."}
          </Alert>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div ref={stageRef} className="qr-stage flex flex-col items-center justify-center gap-4 rounded-xl bg-white p-4">
            <p className="text-center text-2xl font-bold">{session.name}</p>
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrDataUrl} alt="Check-in QR code" className="aspect-square w-full max-w-md [:fullscreen_&]:max-w-[min(80vh,80vw)]" />
            ) : (
              <div className="aspect-square w-full max-w-md animate-pulse rounded-xl bg-black/5" />
            )}
            <p className="text-center text-lg font-semibold">Scan with your phone camera to check in your team</p>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button onClick={fullscreen}>⛶ Projector mode</Button>
            <Button variant="secondary" onClick={download} disabled={!qrDataUrl}>⬇ Download PNG</Button>
            <Button variant="secondary" onClick={copyLink}>Copy link</Button>
            {canEdit && <Button variant="ghost" className="text-red-600" onClick={regenerate}>↻ Regenerate</Button>}
          </div>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <h2 className="font-bold">QR link address</h2>
            <p className="mt-1 text-sm text-black/60">Phones open this address. It must be reachable from the venue Wi-Fi.</p>
            <div className="mt-3">
              <Field label="Base URL" hint="e.g. http://192.168.1.10:3000 (your laptop's IP) or your deployed site">
                <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
              </Field>
            </div>
            {isLocalhost && (
              <div className="mt-3">
                <Alert tone="warn">
                  <b>localhost</b> only works on this computer. Phones can&apos;t open it. Open the admin panel using your laptop&apos;s IP address, or type it above.
                </Alert>
              </div>
            )}
            <p className="mt-3 break-all rounded-lg bg-black/[0.03] p-2 font-mono text-xs">{checkinUrl}</p>
          </Card>
          <Card>
            <h2 className="font-bold">Workshop tips</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-black/70">
              <li>Use Projector mode and keep the QR on screen during check-in.</li>
              <li>Teams with no phone can be marked from the Attendance page.</li>
              <li>Close the session when check-in time is over.</li>
              <li>If the QR is shared outside the venue, regenerate it.</li>
            </ul>
          </Card>
        </div>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit session">
        <SessionForm
          session={session}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            toast("Session saved");
            load();
          }}
        />
      </Modal>
    </>
  );
}
