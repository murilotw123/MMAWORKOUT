"use client";
import clsx from "clsx";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BOTTOM_NAV, NAV, isActive } from "@/lib/nav";
import { getSupabase } from "@/lib/supabase/client";
import { useDataset } from "@/lib/data/hooks";
import { Reminders } from "./reminders";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const { data } = useDataset();

  const signOut = async () => {
    await getSupabase().auth.signOut();
    qc.clear();
    router.replace("/login");
    router.refresh();
  };

  const inTraining = ["/strength", "/fights", "/cardio", "/calendar"].some((p) => isActive(pathname, p));
  const inMore = !BOTTOM_NAV.slice(0, 4).some((n) => isActive(pathname, n.href)) && !inTraining;

  return (
    <div className="min-h-dvh lg:flex">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface/60 px-3 py-5 lg:flex">
        <Link href="/" className="mb-6 px-3">
          <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight">
            PROJECT <span className="text-accent">15</span>
          </span>
          {data?.profile?.display_name && <span className="block text-xs text-muted">{data.profile.display_name}</span>}
        </Link>
        <nav className="no-scrollbar flex-1 space-y-0.5 overflow-y-auto">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={clsx(
                "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
                isActive(pathname, n.href) ? "bg-surface-3 text-fg" : "text-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              <n.icon className={clsx("h-4 w-4", isActive(pathname, n.href) && "text-accent")} />
              {n.label}
            </Link>
          ))}
        </nav>
        <button onClick={signOut} className="mt-3 flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-fg">
          <LogOut className="h-4 w-4" /> Sair
        </button>
      </aside>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-[max(1rem,env(safe-area-inset-top))] lg:max-w-5xl lg:px-8 lg:pb-12 lg:pt-8">
        <Reminders />
        {children}
      </main>

      {/* Barra inferior mobile */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-bg/85 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-lg">
          {BOTTOM_NAV.map((n) => {
            const active = n.href === "/strength" ? inTraining : n.href === "/menu" ? inMore : isActive(pathname, n.href);
            return (
              <Link key={n.href} href={n.href} className={clsx("flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-medium", active ? "text-accent" : "text-subtle")}>
                <n.icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
                {n.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
