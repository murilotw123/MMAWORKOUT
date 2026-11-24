"use client";
import clsx from "clsx";
import type { RecoveryAssessment, RecoveryStatus } from "@/lib/analytics/recovery";
import { Card, InfoNote } from "./ui/primitives";

const LABEL: Record<RecoveryStatus, string> = { green: "Verde", yellow: "Amarelo", red: "Vermelho", insufficient: "Sem dados" };

export function RecoveryBadge({ status }: { status: RecoveryStatus }) {
  const cls = {
    green: "bg-accent-soft text-accent",
    yellow: "bg-warn-soft text-warn",
    red: "bg-danger-soft text-danger",
    insufficient: "bg-surface-2 text-subtle",
  }[status];
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", cls)} title="Indicador de recuperação">
      <span className={clsx("h-2 w-2 rounded-full", { green: "bg-accent", yellow: "bg-warn", red: "bg-danger", insufficient: "bg-subtle" }[status])} />
      {LABEL[status]}
    </span>
  );
}

export function RecoveryCard({ a }: { a: RecoveryAssessment }) {
  const border = { green: "border-accent/40", yellow: "border-warn/40", red: "border-danger/40", insufficient: "border-line" }[a.status];
  return (
    <Card className={clsx("border", border)}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">{a.status === "insufficient" ? "Dados insuficientes" : a.title}</h3>
        <RecoveryBadge status={a.status} />
      </div>
      <p className="mt-1 text-sm leading-6 text-muted">{a.summary}</p>
      {a.factors.length > 0 && (
        <div className="mt-3 divide-y divide-line/60">
          <p className="pb-2 text-[11px] font-medium uppercase tracking-wide text-subtle">Dados que justificam a classificação ({a.logsUsed} registros, últimos 7 dias)</p>
          {a.factors.map((f) => (
            <div key={f.label} className="flex items-start gap-3 py-2">
              <span className={clsx("mt-1.5 h-2 w-2 shrink-0 rounded-full", { good: "bg-accent", warn: "bg-warn", bad: "bg-danger", info: "bg-subtle" }[f.level])} />
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2 text-sm">
                  <span>{f.label}</span>
                  <span className="tabular text-muted">{f.value}</span>
                </div>
                <p className="text-xs text-subtle">{f.detail}</p>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3">
        <InfoNote>{a.disclaimer}</InfoNote>
      </div>
    </Card>
  );
}
