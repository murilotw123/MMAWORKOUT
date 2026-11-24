"use client";
import clsx from "clsx";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function PageHeader({ title, subtitle, action, back }: { title: string; subtitle?: ReactNode; action?: ReactNode; back?: string }) {
  return (
    <header className="mb-5 flex items-end justify-between gap-3 pt-2">
      <div className="min-w-0">
        {back && (
          <Link href={back} className="mb-1 inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
            <ChevronLeft className="h-4 w-4" /> Voltar
          </Link>
        )}
        <h1 className="truncate font-[family-name:var(--font-display)] text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 gap-2">{action}</div>}
    </header>
  );
}

const TRAINING_TABS = [
  { href: "/strength", label: "Musculação" },
  { href: "/fights", label: "Lutas" },
  { href: "/cardio", label: "Cardio" },
  { href: "/calendar", label: "Calendário" },
];

export function TrainingTabs() {
  const pathname = usePathname();
  return (
    <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 lg:hidden">
      {TRAINING_TABS.map((t) => {
        const active = pathname === t.href || pathname.startsWith(t.href + "/");
        return (
          <Link key={t.href} href={t.href} className={clsx("whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium", active ? "bg-fg text-bg" : "bg-surface-2 text-muted")}>
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}

export function SubTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto rounded-xl bg-surface-2 p-1">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} className={clsx("flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-center text-xs font-medium", pathname === t.href ? "bg-surface-3 text-fg" : "text-muted")}>
          {t.label}
        </Link>
      ))}
    </div>
  );
}
