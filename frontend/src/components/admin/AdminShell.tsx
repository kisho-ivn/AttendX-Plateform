"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { FeedbackProvider, PageLoader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import type { AdminUser } from "@/lib/types";

const AdminContext = createContext<AdminUser | null>(null);

export function useAdmin(): AdminUser {
  const user = useContext(AdminContext);
  if (!user) throw new Error("useAdmin must be used inside AdminShell");
  return user;
}

const NAV = [
  { href: "/admin", label: "Dashboard", icon: "◧" },
  { href: "/admin/teams", label: "Teams", icon: "☰" },
  { href: "/admin/sessions", label: "Sessions & QR", icon: "▦" },
  { href: "/admin/users", label: "Staff", icon: "◉", adminOnly: true },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<AdminUser>("/admin/me")
      .then(setUser)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.replace("/admin/login");
        else setError(err.message);
      });
  }, [router]);

  async function logout() {
    await api("/admin/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/admin/login");
  }

  if (error) return <div className="p-8 text-red-700">{error}</div>;
  if (!user) return <PageLoader />;

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  const items = NAV.filter((n) => !n.adminOnly || user.role === "ADMIN");

  return (
    <AdminContext.Provider value={user}>
      <FeedbackProvider>
        <div className="flex min-h-screen flex-1 flex-col lg:flex-row">
          <aside className="border-b border-black/5 bg-ink text-white lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:border-b-0">
            <div className="flex items-center justify-between px-4 py-3 lg:block lg:px-5 lg:py-6">
              <Link href="/admin" className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 text-sm font-black">X</span>
                <span className="font-bold">AttendX Admin</span>
              </Link>
              <button onClick={logout} className="rounded-lg px-3 py-1.5 text-sm text-white/70 hover:bg-white/10 lg:hidden">
                Log out
              </button>
            </div>
            <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3">
              {items.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className={`flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive(n.href) ? "bg-white/15 text-white" : "text-white/65 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span aria-hidden className="w-4 text-center">{n.icon}</span>
                  {n.label}
                </Link>
              ))}
            </nav>
            <div className="absolute bottom-0 hidden w-60 border-t border-white/10 p-4 lg:block">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="text-xs text-white/50">{user.role === "ADMIN" ? "Admin" : "Volunteer"}</p>
              <button onClick={logout} className="mt-2 text-sm text-white/70 hover:text-white">
                Log out →
              </button>
            </div>
          </aside>
          <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </FeedbackProvider>
    </AdminContext.Provider>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-black/60">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
