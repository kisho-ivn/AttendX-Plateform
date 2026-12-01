import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 py-16">
      <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-600 text-xl font-black text-white">X</span>
      <h1 className="mt-6 text-3xl font-bold tracking-tight">AttendX Buildathon</h1>
      <p className="mt-2 text-black/65">
        Teams: scan the QR code shown at the venue to mark attendance and update your project status.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/checkin" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand-600 px-6 font-semibold text-white hover:bg-brand-700">
          Team check-in
        </Link>
        <Link href="/admin" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-6 font-semibold ring-1 ring-black/10 hover:bg-black/[0.03]">
          Admin panel
        </Link>
      </div>
    </main>
  );
}
