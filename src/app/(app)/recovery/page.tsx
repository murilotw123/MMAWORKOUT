"use client";
import { Moon, Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { SERIES, StackedBars, TrendChart } from "@/components/charts";
import { PageHeader } from "@/components/layout/page-header";
import { RecoveryCard } from "@/components/recovery-card";
import { RecoveryForm } from "@/components/forms/recovery-form";
import { Button, Card, CardTitle, EmptyState, ErrorState, PageLoading, SectionTitle, Stat } from "@/components/ui/primitives";
import { assessRecovery } from "@/lib/analytics/recovery";
import { mean, nonNull } from "@/lib/analytics/stats";
import { loadEntries, loadSummary } from "@/lib/analytics/training";
import { useDataset } from "@/lib/data/hooks";
import { addDays, dateRange, formatDate, relativeDay, today } from "@/lib/dates";
import type { RecoveryLog } from "@/lib/types";
import { fmtNum } from "@/lib/units";

export default function RecoveryPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Recovery />
    </Suspense>
  );
}

function Recovery() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const params = useSearchParams();
  const router = useRouter();
  const [sheet, setSheet] = useState<{ open: boolean; rec?: RecoveryLog | null }>({ open: false });
  const t = today();

  useEffect(() => {
    if (params.get("new") === "1" && ds) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSheet({ open: true, rec: ds.recovery.find((r) => r.logged_on === t) ?? null });
      router.replace("/recovery");
    }
  }, [params, router, ds, t]);

  const a = useMemo(() => {
    if (!ds) return null;
    const load = loadSummary(loadEntries(ds.sessions, ds.fights, ds.cardio), t);
    const days = dateRange(addDays(t, -29), t);
    const byDate = new Map(ds.recovery.map((r) => [r.logged_on, r]));
    const last7 = ds.recovery.filter((r) => r.logged_on >= addDays(t, -6));
    return {
      assessment: assessRecovery(ds.recovery, ds.profile, load, ds.fights, t),
      load,
      sleep: days.map((d) => ({ x: d, sleep: byDate.get(d)?.sleep_hours ? Number(byDate.get(d)!.sleep_hours) : 0 })),
      rhr: ds.recovery.filter((r) => r.resting_hr && r.logged_on >= addDays(t, -59)).sort((x, y) => x.logged_on.localeCompare(y.logged_on)).map((r) => ({ date: r.logged_on, value: Number(r.resting_hr) })),
      fatigue: ds.recovery.filter((r) => r.muscle_fatigue && r.logged_on >= addDays(t, -29)).sort((x, y) => x.logged_on.localeCompare(y.logged_on)).map((r) => ({ date: r.logged_on, value: Number(r.muscle_fatigue) })),
      sleep7: mean(nonNull(last7.map((r) => r.sleep_hours)).map(Number)),
      quality7: mean(nonNull(last7.map((r) => r.sleep_quality)).map(Number)),
    };
  }, [ds, t]);

  if (isLoading) return <PageLoading />;
  if (error || !ds || !a) return <ErrorState error={error} onRetry={refetch} />;
  const list = [...ds.recovery].sort((x, y) => y.logged_on.localeCompare(x.logged_on));
  const todayLog = ds.recovery.find((r) => r.logged_on === t);

  return (
    <div>
      <PageHeader
        title="Recuperação"
        subtitle="Sono, fadiga e prontidão."
        action={
          <Button size="sm" onClick={() => setSheet({ open: true, rec: todayLog ?? null })}>
            <Plus className="h-4 w-4" /> {todayLog ? "Editar hoje" : "Registrar"}
          </Button>
        }
      />
      <RecoveryCard a={a.assessment} />

      <div className="mt-3 grid grid-cols-3 gap-3">
        <Stat label="Sono 7d" value={a.sleep7 !== null ? fmtNum(a.sleep7) : "—"} unit={a.sleep7 !== null ? "h" : undefined} sub={`meta ${ds.profile?.sleep_target_hours ?? 7.5} h`} tone={a.sleep7 === null ? undefined : a.sleep7 >= 7 ? "green" : "yellow"} />
        <Stat label="Qualidade" value={a.quality7 !== null ? fmtNum(a.quality7) : "—"} unit={a.quality7 !== null ? "/5" : undefined} sub="média 7 dias" />
        <Stat label="Carga 7d" value={fmtNum(a.load.hours7)} unit="h" sub={`${a.load.restDays7} dia(s) sem treino`} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card>
          <CardTitle>Sono · 30 dias</CardTitle>
          <StackedBars data={a.sleep} series={[{ key: "sleep", name: "Sono", color: SERIES.bjj }]} unit="h" digits={1} target={ds.profile?.sleep_target_hours ?? null} />
        </Card>
        <Card>
          <CardTitle>Fadiga muscular (1–5)</CardTitle>
          <TrendChart data={a.fatigue} digits={0} empty="Sem registros de fadiga." />
        </Card>
        <Card>
          <CardTitle>FC de repouso</CardTitle>
          <TrendChart data={a.rhr} unit="bpm" digits={0} empty="Informe a FC de repouso (relógio ou medição ao acordar) para acompanhar." />
        </Card>
      </div>

      <SectionTitle>Histórico</SectionTitle>
      {list.length === 0 ? (
        <EmptyState icon={<Moon className="h-8 w-8" />} title="Nenhum registro" description="Leva menos de 30 segundos: registre ao acordar." action={<Button size="sm" onClick={() => setSheet({ open: true, rec: null })}>Registrar agora</Button>} />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {list.slice(0, 60).map((r) => (
            <button key={r.id} onClick={() => setSheet({ open: true, rec: r })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/60">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{r.sleep_hours ? `${fmtNum(Number(r.sleep_hours))} h de sono` : "Sono não informado"}</p>
                <p className="truncate text-xs text-muted">
                  {[
                    r.sleep_quality && `qualidade ${r.sleep_quality}/5`,
                    r.muscle_fatigue && `fadiga ${r.muscle_fatigue}/5`,
                    r.soreness && `dor ${r.soreness}/5`,
                    r.stress && `estresse ${r.stress}/5`,
                    r.resting_hr && `FC ${r.resting_hr}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <span className="text-xs text-subtle" title={formatDate(r.logged_on, { withYear: true })}>
                {relativeDay(r.logged_on)}
              </span>
            </button>
          ))}
        </Card>
      )}
      <RecoveryForm open={sheet.open} rec={sheet.rec} onClose={() => setSheet({ open: false })} />
    </div>
  );
}
