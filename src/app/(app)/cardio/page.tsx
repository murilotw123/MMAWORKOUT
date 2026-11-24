"use client";
import { Activity, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { SERIES, StackedBars } from "@/components/charts";
import { PageHeader, TrainingTabs } from "@/components/layout/page-header";
import { FormSheet, type FieldDef } from "@/components/ui/form";
import { Badge, Button, Card, CardTitle, EmptyState, ErrorState, InfoNote, PageLoading, SectionTitle, Stat } from "@/components/ui/primitives";
import { assessRecovery } from "@/lib/analytics/recovery";
import { cardioAdvice, loadEntries, loadSummary, weeklyFrequency } from "@/lib/analytics/training";
import { useDataset, useMutate } from "@/lib/data/hooks";
import { addDays, formatDate, relativeDay, today } from "@/lib/dates";
import { CARDIO_LABELS } from "@/lib/labels";
import type { CardioActivity, CardioSession } from "@/lib/types";
import { fmtNum } from "@/lib/units";

export default function CardioPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const [sheet, setSheet] = useState<{ open: boolean; rec?: CardioSession | null }>({ open: false });
  const t = today();

  const a = useMemo(() => {
    if (!ds) return null;
    const load = loadSummary(loadEntries(ds.sessions, ds.fights, ds.cardio), t);
    const rec = assessRecovery(ds.recovery, ds.profile, load, ds.fights, t);
    const fights7 = ds.fights.filter((f) => f.performed_on >= addDays(t, -6)).length;
    const fatLoss = (ds.profile?.target_body_fat_pct ?? 0) < (ds.profile?.estimated_body_fat_pct ?? 0);
    const c30 = ds.cardio.filter((c) => c.performed_on >= addDays(t, -29));
    return {
      load,
      advice: cardioAdvice(load, fights7, rec.status, fatLoss),
      c30: c30.length,
      min30: c30.reduce((s, c) => s + c.duration_min, 0),
      km30: c30.reduce((s, c) => s + Number(c.distance_km ?? 0), 0),
      weekly: weeklyFrequency([], [], ds.cardio, addDays(t, -55), t).map((w) => ({ x: w.week, cardio: w.cardio })),
    };
  }, [ds, t]);

  if (isLoading) return <PageLoading />;
  if (error || !ds || !a) return <ErrorState error={error} onRetry={refetch} />;
  const list = [...ds.cardio].sort((x, y) => y.performed_on.localeCompare(x.performed_on));

  return (
    <div>
      <PageHeader
        title="Cardio"
        subtitle="Condicionamento complementar."
        action={
          <Button size="sm" onClick={() => setSheet({ open: true, rec: null })}>
            <Plus className="h-4 w-4" /> Atividade
          </Button>
        }
      />
      <TrainingTabs />

      <Card className={a.advice.recommend ? "border-accent/30" : ""}>
        <CardTitle action={<Badge tone={a.advice.recommend ? "green" : "neutral"}>{a.advice.recommend ? "Opcional" : "Não necessário"}</Badge>}>Cardio adicional?</CardTitle>
        <p className="text-sm leading-6 text-muted">{a.advice.text}</p>
        <p className="mt-2 text-[11px] text-subtle">Avaliação baseada na carga total (lutas + musculação + cardio), sessões de luta nos últimos 7 dias e recuperação.</p>
      </Card>

      <div className="mt-3 grid grid-cols-3 gap-3">
        <Stat label="30 dias" value={a.c30} sub="atividades" />
        <Stat label="Tempo" value={fmtNum(a.min30 / 60)} unit="h" sub="30 dias" />
        <Stat label="Distância" value={fmtNum(a.km30)} unit="km" sub="30 dias" />
      </div>

      <Card className="mt-3">
        <CardTitle>Atividades por semana</CardTitle>
        <StackedBars data={a.weekly} series={[{ key: "cardio", name: "Cardio", color: SERIES.cardio }]} xFormatter={(w) => formatDate(w)} />
      </Card>

      <SectionTitle>Histórico</SectionTitle>
      {list.length === 0 ? (
        <EmptyState icon={<Activity className="h-8 w-8" />} title="Nenhuma atividade aeróbica registrada" description="Não é obrigatório: suas lutas já contam como condicionamento." />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {list.map((c) => (
            <button key={c.id} onClick={() => setSheet({ open: true, rec: c })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/60">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {CARDIO_LABELS[c.activity]} · {c.duration_min} min
                </p>
                <p className="truncate text-xs text-muted">
                  {[
                    c.distance_km ? `${fmtNum(Number(c.distance_km), 2)} km` : null,
                    c.distance_km && c.duration_min ? `ritmo ${pace(c.duration_min, Number(c.distance_km))}/km` : null,
                    c.avg_hr ? `FC média ${c.avg_hr}` : null,
                    c.calories_est ? `~${c.calories_est} kcal (estimativa)` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </p>
              </div>
              <span className="text-xs text-subtle">{relativeDay(c.performed_on)}</span>
            </button>
          ))}
        </Card>
      )}
      <div className="mt-4">
        <InfoNote>Calorias de atividades são sempre estimativas (relógios e fórmulas podem errar 20–40%) e não são somadas à meta alimentar.</InfoNote>
      </div>
      <CardioForm open={sheet.open} rec={sheet.rec} onClose={() => setSheet({ open: false })} />
    </div>
  );
}

function pace(min: number, km: number): string {
  if (!km) return "—";
  const p = min / km;
  return `${Math.floor(p)}:${String(Math.round((p % 1) * 60)).padStart(2, "0")}`;
}

function CardioForm({ open, rec, onClose }: { open: boolean; rec?: CardioSession | null; onClose: () => void }) {
  const m = useMutate();
  const fields: FieldDef[] = [
    { name: "activity", label: "Atividade", type: "select", required: true, options: (Object.keys(CARDIO_LABELS) as CardioActivity[]).map((k) => ({ value: k, label: CARDIO_LABELS[k] })) },
    { name: "performed_on", label: "Data", type: "date", required: true, half: true },
    { name: "duration_min", label: "Duração", type: "number", required: true, min: 1, max: 600, unit: "min", half: true },
    { name: "distance_km", label: "Distância", type: "number", min: 0, max: 500, unit: "km", half: true, help: "O ritmo é calculado automaticamente." },
    { name: "intensity", label: "Intensidade (1–10)", type: "number", min: 1, max: 10, step: 1, half: true },
    { name: "avg_hr", label: "FC média", type: "number", min: 30, max: 230, step: 1, unit: "bpm", half: true },
    { name: "max_hr", label: "FC máxima", type: "number", min: 30, max: 240, step: 1, unit: "bpm", half: true },
    { name: "calories_est", label: "Calorias estimadas", type: "number", min: 0, max: 5000, step: 1, unit: "kcal", help: "Informe apenas se tiver a estimativa do relógio/aparelho. Sempre tratada como estimativa." },
    { name: "notes", label: "Observações", type: "textarea" },
  ];
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={rec ? "Editar atividade" : "Nova atividade"}
      fields={fields}
      initial={rec ? { ...rec } : { activity: "walk", performed_on: today(), duration_min: 30, distance_km: "", intensity: "", avg_hr: "", max_hr: "", calories_est: "", notes: "" }}
      onSubmit={async (v) => {
        const payload = {
          activity: v.activity as CardioActivity,
          performed_on: v.performed_on as string,
          duration_min: Number(v.duration_min),
          distance_km: v.distance_km as number | null,
          intensity: v.intensity as number | null,
          avg_hr: v.avg_hr as number | null,
          max_hr: v.max_hr as number | null,
          calories_est: v.calories_est as number | null,
          notes: (v.notes as string) || null,
        };
        if (rec) await m.update("cardio_sessions", rec.id, payload);
        else await m.insert("cardio_sessions", payload);
      }}
      onDelete={rec ? () => m.remove("cardio_sessions", rec.id) : undefined}
    />
  );
}
