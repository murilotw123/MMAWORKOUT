"use client";
import { AlertTriangle, CheckCircle2, CircleSlash, Lightbulb } from "lucide-react";
import type { ReactNode } from "react";
import type { ReportMetrics } from "@/lib/analytics/reports";
import { formatDate } from "@/lib/dates";
import type { Report } from "@/lib/types";
import { fmtNum, kgTo, cmTo, type UnitPrefs } from "@/lib/units";
import { Markdown } from "./markdown";
import { Badge, Card } from "./ui/primitives";

function Row({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 text-sm">
      <span className="text-muted">{label}</span>
      <span className="text-right">
        <span className="tabular">{value}</span>
        {note && <span className="block text-[11px] text-subtle">{note}</span>}
      </span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="p-3.5">
      <h4 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-subtle">{title}</h4>
      <div className="divide-y divide-line/50">{children}</div>
    </Card>
  );
}

function List({ items, icon, tone }: { items: string[]; icon: ReactNode; tone: string }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-1.5">
      {items.map((t) => (
        <li key={t} className="flex gap-2 text-sm leading-5">
          <span className={`mt-0.5 shrink-0 ${tone}`}>{icon}</span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function ReportView({ report, u }: { report: Report; u: UnitPrefs }) {
  if (report.source === "ai" || !report.metrics || !("period" in report.metrics)) {
    return (
      <div className="space-y-3">
        <Card>
          <Markdown text={report.summary ?? ""} />
        </Card>
        <p className="text-[11px] text-subtle">Gerado por IA a partir dos seus registros. Pode conter imprecisões; confira os números nos módulos.</p>
      </div>
    );
  }
  const m = report.metrics as unknown as ReportMetrics;
  const w = (kg: number | null) => (kg === null ? "—" : `${fmtNum(kgTo(kg, u.weight))} ${u.weight}`);
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">
        Período: {formatDate(m.period.from, { withYear: true })} – {formatDate(m.period.to, { withYear: true })} ({m.period.days} dias)
        {m.comparison && ` · comparação: ${formatDate(m.comparison.from)} – ${formatDate(m.comparison.to)}`}
      </p>

      {(m.highlights.length > 0 || m.attention.length > 0) && (
        <Card className="space-y-3">
          <List items={m.highlights} icon={<CheckCircle2 className="h-4 w-4" />} tone="text-accent" />
          <List items={m.attention} icon={<AlertTriangle className="h-4 w-4" />} tone="text-warn" />
        </Card>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <Section title="Composição corporal">
          <Row label="Peso médio" value={w(m.weight.avg)} note={`${m.weight.n} pesagem(ns)`} />
          <Row label="Período de comparação" value={w(m.weight.prevAvg)} note={`${m.weight.prevN} pesagem(ns)`} />
          <Row label="Variação" value={m.weight.change !== null ? `${m.weight.change >= 0 ? "+" : ""}${fmtNum(kgTo(m.weight.change, u.weight))} ${u.weight}` : "—"} note={m.weight.reliable ? "médias com 3+ pesagens" : "dados insuficientes para comparar"} />
          <Row label="Cintura" value={m.waist.last ? `${fmtNum(cmTo(m.waist.last.value, u.length))} ${u.length}` : "—"} note={m.waist.change !== null && m.waist.n > 1 ? `${m.waist.change >= 0 ? "+" : ""}${fmtNum(cmTo(m.waist.change, u.length))} ${u.length}` : m.waist.last ? formatDate(m.waist.last.date) : "não medida"} />
          <Row label="% de gordura" value={m.bodyFat.last ? `${fmtNum(m.bodyFat.last.value)}%` : "—"} note={m.bodyFat.last ? (m.bodyFat.last.isEstimate ? "estimativa" : m.bodyFat.last.method ?? "medido") : undefined} />
          <Row label="Massa magra" value={m.leanMass ? w(m.leanMass.value) : "—"} note={m.leanMass ? "estimativa" : "requer % de gordura medido"} />
        </Section>
        <Section title="Treinamento">
          <Row label="Musculação" value={`${m.training.strength} treino(s)`} note={m.training.adherencePct !== null ? `${Math.round(m.training.adherencePct)}% do planejado (${m.training.strengthPlanned})` : undefined} />
          <Row label="Lutas" value={`${m.training.fights} sessão(ões)`} note={`${m.training.bjj} jiu-jitsu · ${m.training.muayThai} muay thai · ${fmtNum(m.training.fightHours)} h`} />
          <Row label="Intensidade média (lutas)" value={m.training.avgFightIntensity !== null ? `${fmtNum(m.training.avgFightIntensity)}/10` : "—"} />
          <Row label="Cardio" value={`${m.training.cardio} sessão(ões)`} note={`${m.training.cardioMinutes} min`} />
          <Row label="Horas totais" value={`${fmtNum(m.training.totalHours)} h`} />
          <Row label="Carga recente" value={m.load.acwr !== null ? `${Math.round(m.load.acwr * 100)}% da média` : "—"} note={m.load.explanation} />
        </Section>
        <Section title="Força">
          <Row label="Evoluindo" value={m.strength.improving.length} note={m.strength.improving.join(", ") || undefined} />
          <Row label="Estagnados" value={m.strength.stagnant.length} note={m.strength.stagnant.join(", ") || undefined} />
          <Row label="Em queda" value={m.strength.declining.length} note={m.strength.declining.join(", ") || undefined} />
          <Row label="Sem dados suficientes" value={m.strength.insufficient} />
        </Section>
        <Section title="Nutrição e hidratação">
          <Row label="Calorias médias" value={m.nutrition.avgKcal !== null ? `${Math.round(m.nutrition.avgKcal)} kcal` : "—"} note={`${m.nutrition.daysLogged}/${m.nutrition.daysInPeriod} dias registrados`} />
          <Row label="Proteína média" value={m.nutrition.avgProtein !== null ? `${Math.round(m.nutrition.avgProtein)} g` : "—"} note={`${m.nutrition.daysProteinOnTarget} dia(s) na meta`} />
          <Row label="Água média" value={m.water.avgMl !== null ? `${(m.water.avgMl / 1000).toFixed(1)} L` : "—"} note={`${m.water.daysLogged} dia(s)`} />
        </Section>
        <Section title="Sono e recuperação">
          <Row label="Sono médio" value={m.sleep.avg !== null ? `${fmtNum(m.sleep.avg)} h` : "—"} note={`${m.sleep.n} registro(s)`} />
          <Row label="Recuperação" value={<Badge tone={m.recovery.status === "green" ? "green" : m.recovery.status === "yellow" ? "yellow" : m.recovery.status === "red" ? "red" : "neutral"}>{m.recovery.title}</Badge>} />
          {m.recovery.factors.map((f) => (
            <Row key={f.label} label={f.label} value={f.value} />
          ))}
        </Section>
        <Section title="Consistência e metas">
          <Row label="Dias com registro" value={`${m.consistency.daysLogged}/${m.period.days}`} note={`${Math.round(m.consistency.pct)}%`} />
          <Row label="Fotos no período" value={m.photos} />
          {m.goals.map((g) => (
            <Row key={g.title} label={g.title} value={g.current !== null ? `${fmtNum(g.current)} ${g.unit ?? ""}` : "—"} note={`meta ${g.target ?? "—"} ${g.unit ?? ""}${g.reached ? " · atingida" : ""}`} />
          ))}
        </Section>
      </div>

      {m.gaps.length > 0 && (
        <Card>
          <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">Dados ausentes ou insuficientes</h4>
          <List items={m.gaps} icon={<CircleSlash className="h-4 w-4" />} tone="text-subtle" />
        </Card>
      )}
      <Card className="border-accent/30">
        <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">Recomendações práticas</h4>
        <List items={m.recommendations} icon={<Lightbulb className="h-4 w-4" />} tone="text-warn" />
      </Card>
      <p className="text-[11px] text-subtle">Relatório gerado automaticamente a partir dos seus registros, com regras conservadoras. Não substitui avaliação profissional.</p>
    </div>
  );
}
