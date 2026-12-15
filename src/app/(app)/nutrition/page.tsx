"use client";
import { Dumbbell, ExternalLink, Moon, Target } from "lucide-react";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Toggle } from "@/components/ui/form";
import { useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, CardTitle, InfoNote, ProgressBar, SectionTitle, cn } from "@/components/ui/primitives";
import { deadlinePlan, weightGoalStatus } from "@/lib/analytics/weight-goal";
import { useDataset, useMutate, useUpdateProfile } from "@/lib/data/hooks";
import { addDays, formatDate, today } from "@/lib/dates";
import { COMPETITION_TARGET_KG, PLAN_B, PLAN_FIGHT_WEEK, PLAN_GUIDELINES, PLAN_SOURCES, PLAN_RATE_KG_WEEK, PLAN_TARGET_WEIGHT_KG, ROUTINE_RANGE_KG, SLOTS, dayPlanFor, dayRange, mealsOfDay, recommendedMode, sumItems, weeklyAverageKcal, type DayMeal, type PlanMode } from "@/lib/meal-plan";
import type { Dataset } from "@/lib/analytics/dataset";
import { Input } from "@/components/ui/form";
import { Segmented } from "@/components/ui/primitives";
import { fmtNum } from "@/lib/units";

const r50 = (n: number) => Math.round(n / 50) * 50;
const r5 = (n: number) => Math.round(n / 5) * 5;
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const SHORT: Record<number, string> = { 0: "Dom", 1: "Seg", 2: "Ter", 3: "Qua", 4: "Qui", 5: "Sex", 6: "Sáb" };

type GoalRow = Dataset["goals"][number];
const isPlanBGoal = (g: GoalRow) => g.status === "active" && g.title.startsWith("Plano B");
const isPlanBWeightGoal = (g: GoalRow) => isPlanBGoal(g) && g.metric === "weight";
const isCompetitionGoal = (g: GoalRow) => g.metric === "weight" && g.status === "active" && !isPlanBGoal(g) && Number(g.target_value) <= COMPETITION_TARGET_KG + 0.5;
const isRoutineGoal = (g: GoalRow) => g.metric === "weight" && g.status === "active" && !isPlanBGoal(g) && Number(g.target_value) === PLAN_TARGET_WEIGHT_KG;

export default function NutritionPage() {
  const { data: ds } = useDataset();
  const [weekday, setWeekday] = useState<number>(1);
  const [night, setNight] = useState(false);
  const [modeOverride, setModeOverride] = useState<PlanMode | null>(null);
  const current = ds ? weightGoalStatus(ds.measurements, PLAN_TARGET_WEIGHT_KG).current : null;
  const competition = ds ? ds.goals.some(isCompetitionGoal) : false;
  const planB = ds ? ds.goals.some(isPlanBWeightGoal) : false;
  const recommended: PlanMode = planB && !competition ? (current !== null && current > PLAN_B.weightTargetKg + 0.2 ? "secagem" : "manutencao") : recommendedMode(current, competition);
  const mode = modeOverride ?? recommended;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWeekday(new Date().getDay());
  }, []);

  const day = dayPlanFor(weekday);
  const isNight = Boolean(day.nightOptional && night);
  const range = dayRange(day, isNight, mode);
  const meals = mealsOfDay(day, isNight, mode);
  const todayWd = typeof window === "undefined" ? -1 : new Date().getDay();

  return (
    <div>
      <PageHeader title="Alimentação" subtitle={`${planB ? `Plano B · ${PLAN_B.weightTargetKg} kg e ${PLAN_B.bodyFatTargetPct}% até março` : `Peso de rotina ${ROUTINE_RANGE_KG[0]}–${ROUTINE_RANGE_KG[1]} kg`} · ${mode === "secagem" ? "secagem" : "manutenção"} · ~${r50(weeklyAverageKcal(mode))} kcal/dia`} />

      <WeightGoalCard />

      <Card className="mb-3 p-3">
        <p className="mb-2 text-xs text-muted">Fase do cardápio</p>
        <Segmented
          value={mode}
          onChange={(v) => setModeOverride(v === recommended ? null : v)}
          options={[
            { value: "secagem", label: recommended === "secagem" ? "Secagem (recomendado)" : "Secagem" },
            { value: "manutencao", label: recommended === "manutencao" ? "Manutenção (recomendado)" : "Manutenção" },
          ]}
        />
        <p className="mt-2 text-[11px] leading-4 text-subtle">
          {mode === "secagem"
            ? `Sem carboidrato à noite, ~${r50(weeklyAverageKcal("secagem"))} kcal/dia. ${competition ? "Modo competição ativo." : planB ? `Plano B: até a média chegar a ${PLAN_B.weightTargetKg} kg.` : `Até a média ficar entre ${ROUTINE_RANGE_KG[0]} e ${ROUTINE_RANGE_KG[1]} kg.`}`
            : `Carboidrato volta à noite, ~${r50(weeklyAverageKcal("manutencao"))} kcal/dia. Manter ${ROUTINE_RANGE_KG[0]}–${ROUTINE_RANGE_KG[1]} kg e subir cargas.`}
        </p>
      </Card>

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
        <p className="mt-2 text-[11px] leading-4 text-subtle">
          {day.weekend
            ? "Fim de semana: medidas caseiras (gramas entre parênteses, se quiser pesar). Mantenha proteína em todas as refeições e nada de carboidrato à noite."
            : "Gramaturas dos alimentos já prontos (cozidos/grelhados). Medida caseira entre parênteses."}
        </p>
      </Card>

      <div className="mt-3 space-y-3">
        {meals.map((m, i) => (
          <MealCard key={`${day.id}-${m.slot}-${isNight}-${mode}`} meal={m} index={i + 1} weekend={Boolean(day.weekend)} />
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

function MealCard({ meal, index, weekend }: { meal: DayMeal & { whenShown: string }; index: number; weekend: boolean }) {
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
        {option.items.map((i) =>
          weekend ? (
            <li key={i.name} className="flex gap-2">
              <span className="tabular w-7 shrink-0 font-semibold text-accent">{fmtNum(i.qty)}×</span>
              <span>
                {i.name} <span className="text-xs text-subtle">({i.unit} · ≈{i.grams} {i.gUnit})</span>
              </span>
            </li>
          ) : (
            <li key={i.name} className="flex gap-2">
              <span className="tabular w-16 shrink-0 font-semibold text-accent">
                {i.grams} {i.gUnit}
              </span>
              <span>
                {i.name} <span className="text-xs text-subtle">({fmtNum(i.qty)} {i.unit})</span>
              </span>
            </li>
          ),
        )}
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
  const m = useMutate();
  const { toast, confirm } = useUi();
  const [compDate, setCompDate] = useState("");
  if (!ds) return null;
  const compGoal = ds.goals.filter(isCompetitionGoal).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const routineGoal = ds.goals.filter(isRoutineGoal).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const planBGoal = ds.goals.filter(isPlanBWeightGoal).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  const goal = compGoal ?? planBGoal ?? routineGoal;
  const bfLatest = ds.measurements
    .filter((x) => x.metric === "body_fat" && !x.is_estimate)
    .sort((a, b) => b.measured_on.localeCompare(a.measured_on) || b.created_at.localeCompare(a.created_at))[0];

  const activatePlanB = async () => {
    const ok = await confirm({
      title: "Ativar Plano B?",
      message: `Registra a medição de ${formatDate(PLAN_B.baselineDate, { withYear: true })}: ${fmtNum(PLAN_B.baselineWeightKg)} kg e ${fmtNum(PLAN_B.baselineBodyFatPct)}% de gordura (${PLAN_B.baselineMethod}). Cria as metas ${PLAN_B.weightTargetKg} kg até ${formatDate(PLAN_B.weightDueDate, { withYear: true })} e ${PLAN_B.bodyFatTargetPct}% de gordura até ${formatDate(PLAN_B.bodyFatDueDate, { withYear: true })}, atualiza seu perfil e pausa metas de peso anteriores.`,
      confirmLabel: "Ativar",
    });
    if (!ok) return;
    try {
      const has = (metric: string, value: number) =>
        ds.measurements.some((x) => x.metric === metric && x.measured_on === PLAN_B.baselineDate && Math.abs(Number(x.value) - value) < 0.05 && !x.is_estimate);
      const rows = [];
      if (!has("weight", PLAN_B.baselineWeightKg))
        rows.push({ measured_on: PLAN_B.baselineDate, metric: "weight" as const, value: PLAN_B.baselineWeightKg, unit: "kg", method: PLAN_B.baselineMethod, is_estimate: false, notes: "Medição base do Plano B.", custom_name: null });
      if (!has("body_fat", PLAN_B.baselineBodyFatPct))
        rows.push({ measured_on: PLAN_B.baselineDate, metric: "body_fat" as const, value: PLAN_B.baselineBodyFatPct, unit: "%", method: PLAN_B.baselineMethod, is_estimate: false, notes: "Medição base do Plano B (média, manhã em jejum).", custom_name: null });
      if (rows.length) await m.insert("body_measurements", rows);
      for (const old of ds.goals.filter((x) => x.status === "active" && x.metric === "weight" && !isPlanBGoal(x) && !isCompetitionGoal(x))) {
        await m.update("goals", old.id, { status: "paused" });
      }
      const base = { category: "primary" as const, horizon: "custom" as const, unit: null, direction: "decrease" as const, current_value: null, start_date: PLAN_B.baselineDate, status: "active" as const, completed_at: null };
      await m.insert("goals", [
        {
          ...base,
          title: `Plano B · chegar a ${PLAN_B.weightTargetKg} kg`,
          description: "Secagem (sem carboidrato à noite) até ~62 kg, ~0,45 kg/semana, mantendo força. Depois manutenção até março. Pluma IBJJF sem corte de peso.",
          metric: "weight",
          unit: "kg",
          start_value: PLAN_B.baselineWeightKg,
          target_value: PLAN_B.weightTargetKg,
          due_date: PLAN_B.weightDueDate,
        },
        {
          ...base,
          title: `Plano B · ~${PLAN_B.bodyFatTargetPct}% de gordura`,
          description: "Medida na Omron, manhã em jejum, média de 3 dias, a cada 2 semanas.",
          metric: "body_fat",
          unit: "%",
          start_value: PLAN_B.baselineBodyFatPct,
          target_value: PLAN_B.bodyFatTargetPct,
          due_date: PLAN_B.bodyFatDueDate,
        },
      ]);
      await update.mutateAsync({ target_weight_kg: PLAN_B.weightTargetKg, target_body_fat_pct: PLAN_B.bodyFatTargetPct });
      toast("Plano B ativado");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };
  const target = compGoal ? Number(compGoal.target_value) : planBGoal ? Number(planBGoal.target_value) : PLAN_TARGET_WEIGHT_KG;
  const g = weightGoalStatus(ds.measurements, target);
  const inRange = g.current !== null && g.current >= ROUTINE_RANGE_KG[0] - 0.2 && g.current <= ROUTINE_RANGE_KG[1] + 0.2;
  const startW = goal?.start_value ?? g.current ?? 65;
  const plan = goal ? deadlinePlan(Number(startW), goal.start_date, goal.due_date, target, g.current) : null;
  const tone: "green" | "yellow" | "red" | "neutral" = plan
    ? ({ on_plan: "green", done: "green", ahead: "green", behind: "yellow", risky: "red", no_data: "neutral" } as const)[plan.status]
    : inRange ? "green" : g.current === null ? "neutral" : "yellow";
  const label = plan
    ? { on_plan: "no plano", done: "meta atingida", ahead: "adiantado", behind: "atrasado", risky: "prazo arriscado", no_data: "sem pesagens" }[plan.status]
    : inRange ? "na faixa" : g.current === null ? "sem pesagens" : g.current > ROUTINE_RANGE_KG[1] ? "acima da faixa" : "abaixo da faixa";
  const basisLabel = { avg7: "média 7 dias", latest: "última pesagem", estimate: "estimativa", none: "" }[g.basis];
  const progress = g.current === null ? null : Math.max(0, Math.min(100, ((Number(startW) - g.current) / Math.max(0.1, Number(startW) - target)) * 100));

  const createGoal = async (tgt: number, due: string, title: string, description: string, begin: number) => {
    await m.insert("goals", {
      title,
      description,
      category: "primary",
      horizon: "custom",
      metric: "weight",
      unit: "kg",
      direction: "decrease",
      start_value: Math.round(begin * 10) / 10,
      target_value: tgt,
      current_value: null,
      start_date: today(),
      due_date: due,
      status: "active",
      completed_at: null,
    });
  };

  const startRoutineCut = async () => {
    const begin = g.current ?? 65;
    const weeks = Math.max(2, Math.ceil((begin - PLAN_TARGET_WEIGHT_KG) / PLAN_RATE_KG_WEEK));
    const due = addDays(today(), weeks * 7);
    const ok = await confirm({
      title: `Secagem: ${fmtNum(begin)} → ${fmtNum(PLAN_TARGET_WEIGHT_KG)} kg em ${weeks} semanas?`,
      message: `Prazo: ${formatDate(due, { withYear: true })}, ~${fmtNum((begin - PLAN_TARGET_WEIGHT_KG) / weeks, 2)} kg/semana. Ao entrar na faixa de ${ROUTINE_RANGE_KG[0]}–${ROUTINE_RANGE_KG[1]} kg, o cardápio passa para manutenção.`,
      confirmLabel: "Começar",
    });
    if (!ok) return;
    try {
      await createGoal(PLAN_TARGET_WEIGHT_KG, due, `Entrar na faixa de ${ROUTINE_RANGE_KG[0]}–${ROUTINE_RANGE_KG[1]} kg`, "Peso de rotina forte; descer para ~62 kg só na preparação de competição.", begin);
      if (ds.profile?.target_weight_kg !== PLAN_TARGET_WEIGHT_KG) await update.mutateAsync({ target_weight_kg: PLAN_TARGET_WEIGHT_KG });
      toast(`Plano de ${weeks} semanas iniciado`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  const startCompetition = async () => {
    if (!compDate || compDate <= today()) return toast("Escolha a data do campeonato (no futuro).", "error");
    const begin = g.current ?? 64;
    const days = Math.round((Date.parse(compDate) - Date.parse(today())) / 86_400_000);
    const perWeek = (begin - COMPETITION_TARGET_KG) / Math.max(1, days / 7);
    const ok = await confirm({
      title: `Modo competição: ${fmtNum(begin)} → ${COMPETITION_TARGET_KG} kg até ${formatDate(compDate, { withYear: true })}?`,
      message:
        perWeek > 0.8
          ? `Atenção: seriam ~${fmtNum(perWeek, 2)} kg/semana — arriscado para força. Se puder, ative com mais antecedência (3–4 semanas).`
          : `Ritmo de ~${fmtNum(Math.max(0, perWeek), 2)} kg/semana. O cardápio passa para secagem até o campeonato.`,
      confirmLabel: "Ativar",
    });
    if (!ok) return;
    try {
      if (routineGoal) await m.update("goals", routineGoal.id, { status: "paused" });
      await createGoal(COMPETITION_TARGET_KG, compDate, `Competição: ${COMPETITION_TARGET_KG} kg em ${formatDate(compDate, { withYear: true })}`, "Pluma IBJJF: até 64,00 kg com kimono. Sem desidratação — seguir o protocolo da semana da competição.", begin);
      toast("Modo competição ativado");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  const endCompetition = async () => {
    if (!compGoal) return;
    if (!(await confirm({ title: "Encerrar modo competição?", message: "O cardápio volta para a fase recomendada pelo seu peso (faixa de rotina 63–64 kg).", confirmLabel: "Encerrar" }))) return;
    try {
      await m.update("goals", compGoal.id, { status: g.current !== null && g.current <= COMPETITION_TARGET_KG + 0.1 ? "achieved" : "cancelled", completed_at: new Date().toISOString() });
      toast("Modo competição encerrado");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  return (
    <Card className="mb-3 border-accent/30">
      <CardTitle icon={<Target className="h-4 w-4" />} action={<Badge tone={tone}>{label}</Badge>}>
        {compGoal
          ? `Competição · ${COMPETITION_TARGET_KG} kg até ${formatDate(compGoal.due_date)}`
          : planBGoal
            ? `Plano B · ${PLAN_B.weightTargetKg} kg até ${formatDate(planBGoal.due_date)}`
            : `Peso de rotina ${ROUTINE_RANGE_KG[0]}–${ROUTINE_RANGE_KG[1]} kg`}
      </CardTitle>
      <div className="flex items-end justify-between">
        <div>
          <p className="tabular text-2xl font-semibold">{g.current !== null ? `${fmtNum(g.current)} kg` : "—"}</p>
          <p className="text-[11px] text-subtle">{basisLabel}</p>
        </div>
        <div className="text-right text-xs text-muted">
          {g.remaining !== null && g.remaining > 0 && <p>faltam {fmtNum(g.remaining)} kg até {fmtNum(target)}</p>}
          {plan ? (
            <>
              <p>esperado hoje: {fmtNum(plan.expectedToday)} kg</p>
              <p>{fmtNum(plan.weeksLeft)} semana(s) restantes</p>
            </>
          ) : (
            g.perWeek !== null && <p>{g.perWeek >= 0 ? "+" : ""}{fmtNum(g.perWeek, 2)} kg/semana</p>
          )}
        </div>
      </div>
      {(plan || !inRange) && <ProgressBar value={progress} tone={tone === "red" ? "red" : tone === "yellow" ? "yellow" : "green"} className="mt-2" />}

      {plan && (
        <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto text-center">
          {plan.checkpoints.map((c) => {
            const past = c.date <= today();
            const hit = past && g.current !== null && g.current <= c.weight + 0.2;
            return (
              <div key={c.week} className={cn("min-w-[4.5rem] flex-1 rounded-lg py-1.5", hit ? "bg-accent-soft text-accent" : past ? "bg-warn-soft text-warn" : "bg-surface-2 text-muted")}>
                <p className="text-[10px]">Sem {c.week}</p>
                <p className="tabular text-sm font-semibold">{fmtNum(c.weight)}</p>
                <p className="text-[10px]">{formatDate(c.date)}</p>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-2 text-xs leading-5 text-muted">
        {plan
          ? plan.message
          : inRange
            ? "Na faixa de rotina. Cardápio de manutenção: mantenha o peso e suba as cargas."
            : g.current !== null && g.current > ROUTINE_RANGE_KG[1]
              ? "Acima da faixa: siga a secagem até a média entrar em 63–64 kg."
              : g.message}
      </p>

      {planBGoal && (
        <div className="mt-3 rounded-xl bg-surface-2 p-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted">Gordura (meta {PLAN_B.bodyFatTargetPct}% até {formatDate(PLAN_B.bodyFatDueDate)})</span>
            <span className="tabular font-semibold">{bfLatest ? `${fmtNum(Number(bfLatest.value))}%` : "—"}</span>
          </div>
          <ProgressBar
            className="mt-1.5"
            value={bfLatest ? ((PLAN_B.baselineBodyFatPct - Number(bfLatest.value)) / (PLAN_B.baselineBodyFatPct - PLAN_B.bodyFatTargetPct)) * 100 : 0}
          />
          <p className="mt-1 text-[10px] text-subtle">
            {bfLatest ? `Última medição: ${formatDate(bfLatest.measured_on, { withYear: true })}${bfLatest.method ? ` · ${bfLatest.method}` : ""}. Meça a cada 2 semanas.` : "Sem medição de gordura registrada."}
          </p>
        </div>
      )}

      <div className="mt-3 space-y-2">
        {!planBGoal && !compGoal && (
          <Button size="sm" onClick={activatePlanB} loading={m.pending || update.isPending}>
            Ativar Plano B (~{PLAN_B.weightTargetKg} kg e ~{PLAN_B.bodyFatTargetPct}% até março)
          </Button>
        )}
        {!goal && g.current !== null && g.current > ROUTINE_RANGE_KG[1] + 0.2 && (
          <Button size="sm" onClick={startRoutineCut} loading={m.pending}>
            Começar secagem até {fmtNum(PLAN_TARGET_WEIGHT_KG)} kg (~{PLAN_RATE_KG_WEEK} kg/semana)
          </Button>
        )}
        {compGoal ? (
          <Button size="sm" variant="secondary" onClick={endCompetition}>
            Encerrar modo competição
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Input type="date" value={compDate} min={addDays(today(), 1)} onChange={(e) => setCompDate(e.target.value)} aria-label="Data do campeonato" className="h-9 w-40" />
            <Button size="sm" variant="secondary" onClick={startCompetition} loading={m.pending}>
              Modo competição
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
