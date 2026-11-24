"use client";
import { ClipboardList, Plus, Ruler } from "lucide-react";
import { useMemo, useState } from "react";
import { TrendChart } from "@/components/charts";
import { MeasurementSheet } from "@/components/forms/measurement-sheet";
import { PageHeader, SubTabs } from "@/components/layout/page-header";
import { FormSheet, type FieldDef } from "@/components/ui/form";
import { Button, Card, CardTitle, EmptyState, ErrorState, InfoNote, PageLoading, SectionTitle, SourceBadge, Stat, cn } from "@/components/ui/primitives";
import { latestMetric, leanMass, weightSummary } from "@/lib/analytics/body";
import { movingAverage, trend } from "@/lib/analytics/stats";
import { useDataset, useMutate, useUnits } from "@/lib/data/hooks";
import { formatDate, today } from "@/lib/dates";
import { MEASUREMENT_METHODS, METRIC_LABELS } from "@/lib/labels";
import type { BodyMeasurement, MetricKey } from "@/lib/types";
import { canonicalUnit, displayUnit, displayValue, fmtNum, inputToCanonical, kgTo, round } from "@/lib/units";

const METRICS: MetricKey[] = ["weight", "body_fat", "waist", "arm", "chest", "hip", "thigh", "calf", "neck", "height"];
const FULL_ASSESSMENT: MetricKey[] = ["weight", "body_fat", "waist", "arm", "chest", "hip", "thigh", "calf"];

export default function BodyPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const u = useUnits();
  const m = useMutate();
  const [metric, setMetric] = useState<string>("weight");
  const [sheet, setSheet] = useState<{ open: boolean; record?: BodyMeasurement | null; metric?: MetricKey }>({ open: false });
  const [fullOpen, setFullOpen] = useState(false);

  const customNames = useMemo(() => [...new Set((ds?.measurements ?? []).filter((x) => x.metric === "custom" && x.custom_name).map((x) => x.custom_name!))], [ds]);

  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;

  const isCustom = metric.startsWith("custom:");
  const metricKey = (isCustom ? "custom" : metric) as MetricKey;
  const customName = isCustom ? metric.slice(7) : undefined;
  const rows = ds.measurements
    .filter((x) => x.metric === metricKey && (!customName || x.custom_name === customName))
    .sort((a, b) => b.measured_on.localeCompare(a.measured_on) || b.created_at.localeCompare(a.created_at));
  const unitLabel = rows[0] ? displayUnit(metricKey, rows[0].unit, u) : displayUnit(metricKey, canonicalUnit(metricKey), u);
  const asc = [...rows].reverse();
  const realPts = asc.filter((r) => !r.is_estimate).map((r) => ({ date: r.measured_on, value: displayValue(metricKey, Number(r.value), r.unit, u) }));
  const ma = metricKey === "weight" ? new Map(movingAverage(realPts, 7, 3).map((x) => [x.date, x.value])) : new Map<string, number>();
  const chartData = asc.map((r) => {
    const v = displayValue(metricKey, Number(r.value), r.unit, u);
    return { date: r.measured_on, value: r.is_estimate ? null : v, estimate: r.is_estimate ? v : null, avg: ma.get(r.measured_on) ?? null };
  });
  const tr = trend(realPts, metricKey === "weight" ? { minPoints: 5, minSpanDays: 10, stableBand: 0.1 } : { minPoints: 3, minSpanDays: 14, stableBand: 0.2 });
  const latest = latestMetric(rows, metricKey);
  const ws = weightSummary(ds.measurements);
  const lean = leanMass(ds.measurements);
  const label = isCustom ? customName! : METRIC_LABELS[metricKey];

  return (
    <div>
      <PageHeader
        title="Evolução corporal"
        subtitle="Medições reais e estimativas, separadas."
        action={
          <Button size="sm" onClick={() => setSheet({ open: true, metric: isCustom ? undefined : metricKey })}>
            <Plus className="h-4 w-4" /> Medida
          </Button>
        }
      />
      <SubTabs tabs={[{ href: "/body", label: "Medidas" }, { href: "/body/photos", label: "Fotos" }]} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Peso (média 7d)" value={ws.avg7.n >= 3 ? fmtNum(kgTo(ws.avg7.value!, u.weight)) : "—"} unit={ws.avg7.n >= 3 ? u.weight : undefined} sub={`${ws.avg7.n} pesagem(ns) reais em 7 dias`} />
        <Stat
          label="Massa magra"
          value={lean ? fmtNum(kgTo(lean.value, u.weight)) : "—"}
          unit={lean ? u.weight : undefined}
          badge={lean && <SourceBadge estimate />}
          sub={lean ? lean.basis : "Requer % de gordura medido e peso real com até 7 dias de diferença."}
        />
        <Card className="col-span-2 flex items-center justify-between gap-3 p-3.5">
          <div>
            <p className="text-sm font-medium">Avaliação completa</p>
            <p className="text-xs text-muted">Registre várias medidas de uma vez (recomendado a cada 15 dias).</p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setFullOpen(true)}>
            <ClipboardList className="h-4 w-4" /> Registrar
          </Button>
        </Card>
      </div>

      <SectionTitle>Medidas</SectionTitle>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {[...METRICS.map((k) => ({ v: k as string, l: METRIC_LABELS[k] })), ...customNames.map((n) => ({ v: `custom:${n}`, l: n }))].map((o) => (
          <button key={o.v} onClick={() => setMetric(o.v)} className={cn("whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium", metric === o.v ? "bg-fg text-bg" : "bg-surface-2 text-muted")}>
            {o.l}
          </button>
        ))}
      </div>

      <Card className="mt-3">
        <CardTitle action={latest && <SourceBadge estimate={latest.isEstimate} />}>
          {label}
          {latest && (
            <span className="tabular ml-2 text-muted">
              {fmtNum(displayValue(metricKey, latest.value, rows[0]?.unit ?? canonicalUnit(metricKey), u))} {unitLabel}
            </span>
          )}
        </CardTitle>
        <TrendChart data={chartData} unit={unitLabel} minPoints={0} empty={`Nenhum registro de ${label.toLowerCase()}.`} pointsName="Medição" />
        <p className="mt-2 text-[11px] leading-4 text-subtle">
          {tr.status === "insufficient" ? tr.reason : `Tendência: ${tr.perWeek! >= 0 ? "+" : ""}${fmtNum(tr.perWeek!, 2)} ${unitLabel}/semana · ${tr.reason}`} Estimativas são exibidas em amarelo e não entram na tendência.
        </p>
      </Card>

      <SectionTitle>Histórico</SectionTitle>
      {rows.length === 0 ? (
        <EmptyState
          icon={<Ruler className="h-8 w-8" />}
          title={`Sem registros de ${label.toLowerCase()}`}
          description={metricKey === "waist" ? "Meça na altura do umbigo, ao acordar, relaxado, sem apertar a fita." : "Adicione a primeira medição."}
          action={<Button size="sm" onClick={() => setSheet({ open: true, metric: isCustom ? undefined : metricKey })}>Registrar</Button>}
        />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {rows.map((r) => (
            <button key={r.id} onClick={() => setSheet({ open: true, record: r })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/60">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="tabular text-sm font-medium">
                    {fmtNum(displayValue(r.metric, Number(r.value), r.unit, u), 2)} {displayUnit(r.metric, r.unit, u)}
                  </span>
                  <SourceBadge estimate={r.is_estimate} />
                </div>
                <p className="truncate text-xs text-subtle">{[r.method, r.notes].filter(Boolean).join(" · ") || "Sem método informado"}</p>
              </div>
              <span className="text-xs text-muted">{formatDate(r.measured_on, { withYear: true })}</span>
            </button>
          ))}
        </Card>
      )}

      <div className="mt-4">
        <InfoNote>
          Valores são armazenados em unidades métricas e exibidos em {u.weight}/{u.length} (altere em Configurações). Um único registro nunca é tratado como tendência; o peso usa média móvel de 7 dias com pelo menos 3 pesagens.
        </InfoNote>
      </div>

      <MeasurementSheet open={sheet.open} onClose={() => setSheet({ open: false })} record={sheet.record} metric={sheet.metric} />
      <FullAssessmentSheet open={fullOpen} onClose={() => setFullOpen(false)} insert={(rows) => m.insert("body_measurements", rows)} />
    </div>
  );
}

function FullAssessmentSheet({ open, onClose, insert }: { open: boolean; onClose: () => void; insert: (rows: Partial<BodyMeasurement>[]) => Promise<unknown> }) {
  const u = useUnits();
  const fields: FieldDef[] = [
    { name: "measured_on", label: "Data", type: "date", required: true },
    ...FULL_ASSESSMENT.map<FieldDef>((k) => ({ name: k, label: METRIC_LABELS[k], type: "number", min: 0.1, max: 1000, half: true, unit: displayUnit(k, canonicalUnit(k), u) })),
    { name: "method", label: "Método (medidas)", type: "text", list: MEASUREMENT_METHODS.default, placeholder: "Fita métrica" },
    { name: "bf_method", label: "Método do % de gordura", type: "text", list: MEASUREMENT_METHODS.body_fat },
    { name: "bf_estimate", label: "% de gordura é estimativa", type: "toggle" },
    { name: "notes", label: "Observação", type: "textarea" },
  ];
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title="Avaliação completa"
      fields={fields}
      initial={{ measured_on: today(), method: "Fita métrica", bf_method: "", bf_estimate: false, notes: "" }}
      intro={<p className="text-xs text-muted">Preencha apenas o que foi medido. Campos vazios não são registrados.</p>}
      successMessage="Avaliação registrada"
      onSubmit={async (v) => {
        const out: Partial<BodyMeasurement>[] = [];
        for (const k of FULL_ASSESSMENT) {
          if (v[k] === null || v[k] === undefined || v[k] === "") continue;
          const unit = canonicalUnit(k);
          out.push({
            measured_on: v.measured_on as string,
            metric: k,
            value: round(inputToCanonical(k, Number(v[k]), unit, u), 2),
            unit,
            method: k === "body_fat" ? (v.bf_method as string) || null : k === "weight" ? null : (v.method as string) || null,
            is_estimate: k === "body_fat" ? Boolean(v.bf_estimate) : false,
            notes: (v.notes as string) || null,
          });
        }
        if (!out.length) throw new Error("Preencha ao menos uma medida.");
        await insert(out);
      }}
    />
  );
}
