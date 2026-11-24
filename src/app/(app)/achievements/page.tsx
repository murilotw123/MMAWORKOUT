"use client";
import { Flame, Lock, Medal as MedalIcon } from "lucide-react";
import { useMemo } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, ErrorState, InfoNote, PageLoading, ProgressRing, SectionTitle, Stat, cn } from "@/components/ui/primitives";
import { consistencyLevel, currentStreak, loggedDays, longestStreak, medals, strengthAdherence } from "@/lib/analytics/consistency";
import { useDataset } from "@/lib/data/hooks";
import { addDays, dateRange, formatDate, today } from "@/lib/dates";

export default function AchievementsPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const t = today();
  const a = useMemo(() => {
    if (!ds) return null;
    const days = loggedDays(ds);
    const last30 = dateRange(addDays(t, -29), t).filter((d) => days.has(d)).length;
    const foodDays = new Set(ds.foodLogs.map((f) => f.eaten_on));
    return {
      days,
      streak: currentStreak(days, t),
      best: longestStreak(days),
      pct30: (last30 / 30) * 100,
      level: consistencyLevel((last30 / 30) * 100),
      foodDays30: dateRange(addDays(t, -29), t).filter((d) => foodDays.has(d)).length,
      foodStreak: currentStreak(foodDays, t),
      adherence: strengthAdherence(ds, addDays(t, -27), t),
      goalsDone: ds.goals.filter((g) => g.status === "achieved").length,
      medals: medals(ds, t),
    };
  }, [ds, t]);

  if (isLoading) return <PageLoading />;
  if (error || !ds || !a) return <ErrorState error={error} onRetry={refetch} />;
  const earned = a.medals.filter((m) => m.earned).length;
  const heat = dateRange(addDays(t, -83), t);

  return (
    <div>
      <PageHeader title="Conquistas" subtitle="Consistência, não excesso." />
      <Card className="flex items-center gap-4">
        <ProgressRing value={a.pct30} size={88} stroke={8}>
          <div className="text-center">
            <p className="tabular text-lg font-semibold">{Math.round(a.pct30)}%</p>
            <p className="text-[9px] text-subtle">30 dias</p>
          </div>
        </ProgressRing>
        <div>
          <p className="text-[11px] uppercase tracking-wide text-subtle">Nível {a.level.level}</p>
          <p className="text-lg font-semibold">{a.level.name}</p>
          {a.level.next && <p className="text-xs text-muted">Próximo: {a.level.next}</p>}
        </div>
      </Card>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Sequência atual" value={a.streak} unit="dias" badge={<Flame className="h-4 w-4 text-warn" />} sub={`recorde: ${a.best} dias`} />
        <Stat label="Alimentação" value={a.foodDays30} unit="/30" sub={`sequência: ${a.foodStreak} dia(s)`} />
        <Stat label="Musculação (28d)" value={`${a.adherence.done}/${a.adherence.planned}`} sub="treinos planejados cumpridos" />
        <Stat label="Metas atingidas" value={a.goalsDone} />
      </div>

      <SectionTitle>Últimas 12 semanas</SectionTitle>
      <Card>
        <div className="grid grid-flow-col grid-rows-7 gap-[3px]" aria-label="Mapa de dias com registro">
          {heat.map((d) => (
            <div key={d} title={formatDate(d, { withYear: true })} className={cn("aspect-square rounded-[3px]", a.days.has(d) ? "bg-accent" : "bg-surface-3")} />
          ))}
        </div>
        <p className="mt-2 text-[11px] text-subtle">Verde = dia com algum registro real (treino, refeição, sono, água, medida, check-in...).</p>
      </Card>

      <SectionTitle>
        Medalhas · {earned}/{a.medals.length}
      </SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {a.medals.map((m) => (
          <Card key={m.id} className={cn("flex flex-col items-center p-4 text-center", !m.earned && "opacity-50")}>
            <div className={cn("mb-2 flex h-12 w-12 items-center justify-center rounded-full", m.earned ? "bg-warn-soft" : "bg-surface-3")}>
              {m.earned ? <MedalIcon className="h-6 w-6 text-warn" /> : <Lock className="h-5 w-5 text-subtle" />}
            </div>
            <p className="text-sm font-semibold">{m.title}</p>
            <p className="mt-1 text-[11px] leading-4 text-muted">{m.description}</p>
            {m.progress && !m.earned && <p className="mt-1 text-[11px] text-subtle">{m.progress}</p>}
          </Card>
        ))}
      </div>
      <div className="mt-4">
        <InfoNote>Não existem medalhas por “mais treinos” ou “mais volume”: treinos acima do planejado não aumentam pontuação. O objetivo é incentivar regularidade, registro e recuperação.</InfoNote>
      </div>
    </div>
  );
}
