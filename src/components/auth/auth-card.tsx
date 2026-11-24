import type { ReactNode } from "react";

export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm animate-fade-in">
        <div className="mb-8 text-center">
          <div className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight">
            PROJECT <span className="text-accent">15</span>
          </div>
          <p className="mt-1 text-xs uppercase tracking-[0.2em] text-subtle">Evolução física e performance</p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-6">
          <h1 className="text-lg font-semibold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="mt-5">{children}</div>
        </div>
        {footer && <div className="mt-5 text-center text-sm text-muted">{footer}</div>}
      </div>
    </div>
  );
}
