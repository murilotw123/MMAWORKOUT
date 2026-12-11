"use client";
import { Dumbbell, ExternalLink, Moon, Target } from "lucide-react";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Toggle } from "@/components/ui/form";
import { useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, CardTitle, InfoNote, ProgressBar, SectionTitle, cn } from "@/components/ui/primitives";
import { weightGoalStatus } from "@/lib/analytics/weight-goal";
import { useDataset, useUpdateProfile } from "@/lib/data/hooks";
import { formatDate } from "@/lib/dates";
import { PLAN_FIGHT_WEEK, PLAN_GUIDELINES, PLAN_SOURCES, PLAN_TARGET_WEIGHT_KG, SLOTS, dayPlanFor, dayRange, mealsOfDay, sumItems, weeklyAverageKcal, type DayMeal } from "@/lib/meal-plan";
import { fmtNum } from "@/lib/units";

const r50 = (n: number) => Math.round(n / 50) * 50;
const r5 = (n: number) => Math.round(n / 5) * 5;
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const SHORT: Record<number, string> = { 0: "Dom", 1: "Seg", 2: "Ter", 3: "Qua", 4: "Qui", 5: "Sex", 6: "Sáb" };

export default function NutritionPage() {
  const [weekday, setWeekday] = useState<number>(1);
  const [night, setNight] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWeekday(new Date().getDay());
  }, []);

  const day = dayPlanFor(weekday);
  const isNight = Boolean(day.nightOptional && night);
  const range = dayRange(day, isNight);
  const meals = mealsOfDay(day, isNight);
  const todayWd = typeof window === "undefined" ? -1 : new Date().getDay();

  return (
    <div>
      <PageHeader title="Alimentação" subtitle={`Rumo aos ${PLAN_TARGET_WEIGHT_KG} kg · média ~${r50(weeklyAverageKcal())} kcal/dia`} />

      <WeightGoalCard />

      <div className="mt-3 grid grid-cols-7 gap-1">
        {ORDER.map((wd) => (
          <button
            key={wd}
            onClick={() => setWeekday(wd)}
            className={cn("rounded-xl py-2 text-xs font-medium", weekday === wd ? "bg-fg text-bg" : "bg-surface-2 text-muted", wd === todayWd && weekday !== wd && "ring-1 ring-accent/60")}
            aria-pressed={weekday === wd}
          >
            {SHORT[wd]}
          </button>
        ))}
      </div>

      <Card className="mt-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-lg font-semibold">{day.label}</p>
            <ul className="mt-1 space-y-0.5 text-xs text-muted">
              {day.trainings.map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Dumbbell className="h-3.5 w-3.5 text-accent" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <Badge tone={day.intensity === "alta" ? "yellow" : day.intensity === "leve" ? "blue" : "neutral"}>dia {day.intensity}</Badge>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-surface-2 p-2.5">
            <p className="tabular text-lg font-semibold">
              ~{r50(range.kcal[0])}–{r50(range.kcal[1])}
            </p>
            <p className="text-[11px] text-muted">kcal no dia</p>
          </div>
          <div className="rounded-xl bg-surface-2 p-2.5">
            <p className="tabular text-lg font-semibold">
              {r5(range.protein[0])}–{r5(range.protein[1])} g
            </p>
            <p className="text-[11px] text-muted">proteína</p>
          </div>
        </div>
        {day.nightOptional && (
          <div className="mt-2 rounded-xl bg-surface-2 px-3">
            <Toggle checked={night} onChange={setNight} label={<span className="flex items-center gap-1.5"><Moon className="h-4 w-4 text-info" /> Treino à noite hoje</span>} description="Lanche vira pré-treino, entra o pós-treino e a ceia sai." />
          </div>
        )}
        {day.note && <p className="mt-2 text-[11px] leading-4 text-subtle">{day.note}</p>}
      </Card>

      <div className="mt-3 space-y-3">
        {meals.map((m, i) => (
          <MealCard key={`${day.id}-${m.slot}-${isNight}`} meal={m} index={i + 1} />
        ))}
      </div>

      <SectionTitle>Visão da semana</SectionTitle>
      <Card className="divide-y divide-line/60 p-0">
        {ORDER.map((wd) => {
          const d = dayPlanFor(wd);
          const r = dayRange(d);
          return (
            <button key={wd} onClick={() => setWeekday(wd)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-2/60">
              <span className="w-10 text-sm font-medium">{SHORT[wd]}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-muted">{d.trainings.join(" · ")}</span>
              <span className="tabular text-xs">~{r50((r.kcal[0] + r.kcal[1]) / 2)} kcal</span>
            </button>
          );
        })}
      </Card>

      <SectionTitle>Semana da competição</SectionTitle>
      <Card>
        <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-5 text-muted">
          {PLAN_FIGHT_WEEK.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ol>
      </Card>

      <SectionTitle>Orientações</SectionTitle>
      <Card>
        <ul className="space-y-1.5 text-xs leading-5 text-muted">
          {PLAN_GUIDELINES.map((g) => (
            <li key={g}>• {g}</li>
          ))}
        </ul>
      </Card>

      <div className="mt-4 space-y-3">
        <InfoNote>Valores aproximados (Tabela TACO e rótulos médios) — medidas caseiras variam. Acompanhe a média de peso e a cintura em Evolução corporal para ajustar a cada 2 semanas. Referência geral, não substitui acompanhamento com nutricionista.</InfoNote>
        <Card>
          <CardTitle>Referências</CardTitle>
          <ul className="space-y-1.5 text-xs">
            {PLAN_SOURCES.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent">
                  {s.label} <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function MealCard({ meal, index }: { meal: DayMeal & { whenShown: string }; index: number }) {
  const slot = SLOTS[meal.slot];
  const [selected, setSelected] = useState(slot.options[0].id);
  const option = slot.options.find((o) => o.id === selected) ?? slot.options[0];
  const total = sumItems(option.items);

  return (
    <Card className="p-3">
      <div className="flex items-start gap-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">{index}</span>
        <div className="min-w-0">
          <p className="font-semibold">{slot.title}</p>
          <p className="text-[11px] text-subtle">{meal.whenShown}</p>
        </div>
      </div>

      {slot.options.length > 1 && (
        <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
          {slot.options.map((o) => (
            <button
              key={o.id}
              onClick={() => setSelected(o.id)}
              className={cn("whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium", selected === o.id ? "bg-fg text-bg" : "bg-surface-2 text-muted")}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      <ul className="mt-2 space-y-1 text-sm">
        {option.items.map((i) => (
          <li key={i.name} className="flex gap-2">
            <span className="tabular w-7 shrink-0 font-semibold text-accent">{fmtNum(i.qty)}×</span>
            <span>
              {i.name} <span className="text-xs text-subtle">({i.unit})</span>
            </span>
          </li>
        ))}
      </ul>
      {option.tip && <p className="mt-1.5 text-[11px] text-subtle">{option.tip}</p>}
      <p className="tabular mt-2 text-xs text-muted">
        ~{Math.round(total.kcal)} kcal · {Math.round(total.protein_g)} g prot · {Math.round(total.carbs_g)} g carb · {Math.round(total.fat_g)} g gord
      </p>
    </Card>
  );
}

function WeightGoalCard() {
  const { data: ds } = useDataset();
  const update = useUpdateProfile();
  const { toast } = useUi();
  if (!ds) return null;
  const g = weightGoalStatus(ds.measurements, PLAN_TARGET_WEIGHT_KG);
  const start = 64;
  const progress = g.current === null ? null : Math.max(0, Math.min(100, ((start - g.current) / (start - PLAN_TARGET_WEIGHT_KG)) * 100));
  const tone = g.pace === "on_track" || g.pace === "reached" ? "green" : g.pace === "too_fast" || g.pace === "gaining" ? "red" : g.pace === "slow" ? "yellow" : "neutral";
  const paceLabel = { insufficient: "medindo ritmo", on_track: "no ritmo", slow: "lento", too_fast: "rápido demais", gaining: "subindo", reached: "meta atingida" }[g.pace];
  const basisLabel = { avg7: "média 7 dias", latest: "última pesagem", estimate: "estimativa", none: "" }[g.basis];
  const targetSet = ds.profile?.target_weight_kg === PLAN_TARGET_WEIGHT_KG;
  return (
    <Card className="mb-3 border-accent/30">
      <CardTitle icon={<Target className="h-4 w-4" />} action={<Badge tone={tone}>{paceLabel}</Badge>}>
        Rumo aos {PLAN_TARGET_WEIGHT_KG} kg
      </CardTitle>
      <div className="flex items-end justify-between">
        <div>
          <p className="tabular text-2xl font-semibold">{g.current !== null ? `${fmtNum(g.current)} kg` : "—"}</p>
          <p className="text-[11px] text-subtle">{basisLabel}</p>
        </div>
        <div className="text-right text-xs text-muted">
          {g.remaining !== null && g.remaining > 0 && <p>faltam {fmtNum(g.remaining)} kg</p>}
          {g.perWeek !== null && <p>{g.perWeek >= 0 ? "+" : ""}{fmtNum(g.perWeek, 2)} kg/semana</p>}
          {g.eta && <p>previsão: {formatDate(g.eta[0])} – {formatDate(g.eta[1])}</p>}
        </div>
      </div>
      <ProgressBar value={progress} tone={tone === "red" ? "red" : tone === "yellow" ? "yellow" : "green"} className="mt-2" />
      <p className="mt-2 text-xs leading-5 text-muted">{g.message}</p>
      {!targetSet && (
        <Button
          size="sm"
          variant="secondary"
          className="mt-2"
          loading={update.isPending}
          onClick={() =>
            update
              .mutateAsync({ target_weight_kg: PLAN_TARGET_WEIGHT_KG })
              .then(() => toast(`Meta de peso definida: ${PLAN_TARGET_WEIGHT_KG} kg`))
              .catch((e) => toast(e.message, "error"))
          }
        >
          Usar {PLAN_TARGET_WEIGHT_KG} kg como meta de peso do app
        </Button>
      )}
    </Card>
  );
}
