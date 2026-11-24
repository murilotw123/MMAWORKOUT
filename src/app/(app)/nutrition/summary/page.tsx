"use client";
import { useMemo, useState } from "react";
import { SERIES, StackedBars } from "@/components/charts";
import { PageHeader, SubTabs } from "@/components/layout/page-header";
import { useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, CardTitle, ErrorState, InfoNote, PageLoading, Segmented, Stat } from "@/components/ui/primitives";
import { metricPoints } from "@/lib/analytics/body";
import { estimateMaintenance, nutritionByDay, nutritionSummary } from "@/lib/analytics/nutrition";
import { useDataset, useUpdateProfile } from "@/lib/data/hooks";
import { addDays, dateRange, today } from "@/lib/dates";
import { NUTRITION_TABS } from "@/lib/nav";
import { fmtNum } from "@/lib/units";

export default function NutritionSummaryPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const updateProfile = useUpdateProfile();
  const { toast, confirm } = useUi();
  const [range, setRange] = useState<"7" | "30">("7");
  const t = today();

  const a = useMemo(() => {
    if (!ds) return null;
    const from = addDays(t, -(Number(range) - 1));
    const s = nutritionSummary(ds.foodLogs, from, t, ds.profile);
    const month = nutritionSummary(ds.foodLogs, addDays(t, -29), t, ds.profile);
    const maint = estimateMaintenance(ds.foodLogs, metricPoints(ds.measurements, "weight"), t);
    const byDay = nutritionByDay(ds.foodLogs);
    const days = dateRange(addDays(t, -29), t);
    return {
      s,
      month,
      maint,
      protein: days.map((d) => ({ x: d, protein: byDay.get(d) ? Math.round(byDay.get(d)!.protein) : 0 })),
      kcal: days.map((d) => ({ x: d, kcal: byDay.get(d) && byDay.get(d)!.missingKcal === 0 ? Math.round(byDay.get(d)!.kcal) : 0 })),
    };
  }, [ds, range, t]);

  if (isLoading) return <PageLoading />;
  if (error || !ds || !a) return <ErrorState error={error} onRetry={refetch} />;
  const p = ds.profile;
  const { s } = a;

  const applyTarget = async (kcal: number) => {
    const ok = await confirm({
      title: `Definir meta de ${kcal} kcal?`,
      message: "Esta é uma sugestão baseada em estimativas. Você pode alterar ou remover a meta a qualquer momento em Configurações. A fase nutricional passará para 'déficit moderado'.",
      confirmLabel: "Definir meta",
    });
    if (!ok) return;
    try {
      await updateProfile.mutateAsync({ calorie_target_kcal: kcal, nutrition_phase: "deficit" });
      toast("Meta calórica definida");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  return (
    <div>
      <PageHeader title="Alimentação" />
      <SubTabs tabs={NUTRITION_TABS} />

      <Segmented
        value={range}
        onChange={setRange}
        className="mb-3"
        options={[
          { value: "7", label: "Média semanal" },
          { value: "30", label: "Média mensal" },
        ]}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Calorias médias" value={s.avgKcal !== null ? Math.round(s.avgKcal) : "—"} unit={s.avgKcal !== null ? "kcal" : undefined} sub={`${s.daysLogged - s.incompleteDays} dia(s) completos`} />
        <Stat
          label="Proteína média"
          value={s.avgProtein !== null ? Math.round(s.avgProtein) : "—"}
          unit={s.avgProtein !== null ? "g" : undefined}
          tone={s.avgProtein !== null && p?.protein_target_min_g ? (s.avgProtein >= p.protein_target_min_g ? "green" : "yellow") : undefined}
          sub={p?.protein_target_min_g ? `meta ${p.protein_target_min_g}–${p.protein_target_max_g} g · ${s.daysProteinOnTarget} dia(s) na meta` : "sem meta"}
        />
        <Stat label="Carboidratos" value={s.avgCarbs !== null ? Math.round(s.avgCarbs) : "—"} unit={s.avgCarbs !== null ? "g" : undefined} sub="média dos dias registrados" />
        <Stat label="Gorduras" value={s.avgFat !== null ? Math.round(s.avgFat) : "—"} unit={s.avgFat !== null ? "g" : undefined} sub="média dos dias registrados" />
      </div>

      <Card className="mt-3">
        <CardTitle action={<Badge tone={s.coveragePct >= 70 ? "green" : s.coveragePct >= 40 ? "yellow" : "neutral"}>{Math.round(s.coveragePct)}% dos dias</Badge>}>Cobertura de registro</CardTitle>
        <p className="text-sm text-muted">
          {s.daysLogged} de {s.daysInPeriod} dias com alimentação registrada.
        </p>
        <ul className="mt-2 space-y-1 text-xs text-subtle">
          {s.notes.map((n) => (
            <li key={n}>• {n}</li>
          ))}
        </ul>
      </Card>

      <Card className="mt-3">
        <CardTitle>Distribuição de macronutrientes</CardTitle>
        {s.macroSplit ? (
          <>
            <div className="flex h-3 overflow-hidden rounded-full">
              <div style={{ width: `${s.macroSplit.protein}%`, background: SERIES.strength }} />
              <div style={{ width: `${s.macroSplit.carbs}%`, background: SERIES.bjj }} className="border-l-2 border-surface" />
              <div style={{ width: `${s.macroSplit.fat}%`, background: SERIES.muay_thai }} className="border-l-2 border-surface" />
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: SERIES.strength }} /> Proteínas {fmtNum(s.macroSplit.protein, 0)}%</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: SERIES.bjj }} /> Carboidratos {fmtNum(s.macroSplit.carbs, 0)}%</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: SERIES.muay_thai }} /> Gorduras {fmtNum(s.macroSplit.fat, 0)}%</span>
            </div>
            <p className="mt-2 text-[11px] text-subtle">Percentual das calorias vindas de cada macronutriente (4/4/9 kcal por grama).</p>
          </>
        ) : (
          <p className="text-sm text-muted">Sem dados suficientes.</p>
        )}
      </Card>

      <Card className="mt-3">
        <CardTitle action={<Badge tone={a.maint.status === "estimated" ? "yellow" : "neutral"}>{a.maint.status === "estimated" ? "Estimativa" : "Dados insuficientes"}</Badge>}>Calorias de manutenção</CardTitle>
        {p?.maintenance_kcal_known && <p className="mb-2 text-sm">Valor informado por você: {p.maintenance_kcal_known} kcal</p>}
        {a.maint.status === "estimated" ? (
          <>
            <p className="tabular text-2xl font-semibold">~{a.maint.maintenanceKcal} kcal</p>
            <p className="mt-1 text-xs leading-5 text-muted">{a.maint.basis}</p>
            <div className="mt-3 rounded-xl bg-surface-2 p-3">
              <p className="text-sm">
                Sugestão de meta moderada (déficit 10–15%): <strong>{a.maint.suggestedRange![0]}–{a.maint.suggestedRange![1]} kcal</strong>
              </p>
              <p className="mt-1 text-[11px] text-subtle">Déficits agressivos prejudicam desempenho nas lutas e recuperação. Proteína alta e sono adequado são prioridade.</p>
              <Button size="sm" className="mt-2" onClick={() => applyTarget(a.maint.suggestedRange![1])}>
                Usar {a.maint.suggestedRange![1]} kcal como meta
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">{a.maint.basis}</p>
            <ul className="mt-2 space-y-1 text-xs text-subtle">
              {a.maint.reasons.map((r) => (
                <li key={r}>• {r}</li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card>
          <CardTitle>Proteína · 30 dias</CardTitle>
          <StackedBars data={a.protein} series={[{ key: "protein", name: "Proteína", color: SERIES.strength }]} unit="g" target={p?.protein_target_min_g ?? null} />
        </Card>
        <Card>
          <CardTitle>Calorias · 30 dias (dias completos)</CardTitle>
          <StackedBars data={a.kcal} series={[{ key: "kcal", name: "Calorias", color: SERIES.cardio }]} unit="kcal" target={p?.calorie_target_kcal ?? null} />
        </Card>
      </div>
      <div className="mt-3">
        <InfoNote>Distinção dos dados: calorias registradas (itens com valor informado), estimadas (itens marcados como estimativa), metas sugeridas (calculadas pelo app, só aplicadas com sua confirmação) e dados ausentes (dias sem registro ou itens sem valor — nunca contados como zero).</InfoNote>
      </div>
    </div>
  );
}
