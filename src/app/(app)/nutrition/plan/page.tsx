"use client";
import { Check, ExternalLink, Plus } from "lucide-react";
import { useState } from "react";
import { PageHeader, SubTabs } from "@/components/layout/page-header";
import { Input } from "@/components/ui/form";
import { useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, CardTitle, ErrorState, InfoNote, PageLoading, Segmented, cn } from "@/components/ui/primitives";
import { useDataset, useMutate, useUpdateProfile } from "@/lib/data/hooks";
import { formatDate, today } from "@/lib/dates";
import { MEAL_PLAN, PLAN_GUIDELINES, PLAN_SOURCES, dailyRange, sumItems, type PlanMeal, type PlanOption } from "@/lib/meal-plan";
import { NUTRITION_TABS } from "@/lib/nav";
import type { FoodLog } from "@/lib/types";
import { fmtNum, round } from "@/lib/units";

const PLAN_PREFIX = "Cardápio:";

export default function MealPlanPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const updateProfile = useUpdateProfile();
  const { toast, confirm } = useUi();
  const [date, setDate] = useState(today());
  const [dayType, setDayType] = useState<"training" | "rest">("training");

  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;

  const training = dailyRange(true);
  const rest = dailyRange(false);
  const p = ds.profile;
  const logsOfDay = ds.foodLogs.filter((f) => f.eaten_on === date && f.notes?.startsWith(PLAN_PREFIX));
  const meals = MEAL_PLAN.filter((m) => dayType === "training" || !m.trainingOnly);
  const proteinOutdated = (p?.protein_target_min_g ?? 0) < 140;

  const applyProteinTarget = async () => {
    const ok = await confirm({
      title: "Atualizar meta de proteína para 140–170 g?",
      message: "É a faixa que o cardápio entrega (≈ 2,2–2,6 g/kg para 65 kg). Você pode mudar quando quiser em Configurações.",
      confirmLabel: "Atualizar",
    });
    if (!ok) return;
    try {
      await updateProfile.mutateAsync({ protein_target_min_g: 140, protein_target_max_g: 170 });
      toast("Meta de proteína atualizada");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  return (
    <div>
      <PageHeader title="Alimentação" subtitle="Cardápio de 8 semanas em medidas caseiras." />
      <SubTabs tabs={NUTRITION_TABS} />

      <Card>
        <CardTitle>Seu cardápio · recomposição corporal</CardTitle>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="text-[11px] text-subtle">Dia de treino</p>
            <p className="tabular text-lg font-semibold">
              ~{Math.round(training.kcal[0] / 50) * 50}–{Math.round(training.kcal[1] / 50) * 50}
            </p>
            <p className="text-[11px] text-muted">kcal · {Math.round(training.protein[0] / 5) * 5}–{Math.round(training.protein[1] / 5) * 5} g proteína</p>
          </div>
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="text-[11px] text-subtle">Dia de descanso</p>
            <p className="tabular text-lg font-semibold">
              ~{Math.round(rest.kcal[0] / 50) * 50}–{Math.round(rest.kcal[1] / 50) * 50}
            </p>
            <p className="text-[11px] text-muted">kcal · {Math.round(rest.protein[0] / 5) * 5}–{Math.round(rest.protein[1] / 5) * 5} g proteína</p>
          </div>
        </div>
        <ul className="mt-3 space-y-1.5 text-xs leading-5 text-muted">
          {PLAN_GUIDELINES.map((g) => (
            <li key={g}>• {g}</li>
          ))}
        </ul>
        {proteinOutdated && (
          <Button size="sm" variant="secondary" className="mt-3" onClick={applyProteinTarget} loading={updateProfile.isPending}>
            Ajustar meta de proteína do app para 140–170 g
          </Button>
        )}
      </Card>

      <div className="mt-3 grid grid-cols-[1fr_auto] items-end gap-2">
        <Segmented
          value={dayType}
          onChange={setDayType}
          options={[
            { value: "training", label: "Dia de treino" },
            { value: "rest", label: "Dia de descanso" },
          ]}
        />
        <Input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Data do registro" className="w-40" />
      </div>
      <p className="mt-1 text-[11px] text-subtle">
        Escolha uma opção por refeição e toque em <strong>Registrar</strong> — entra no diário de {formatDate(date, { withWeekday: true })} como estimativa. Comeu diferente? Ajuste o item no Diário.
      </p>

      <div className="mt-3 space-y-3">
        {meals.map((m) => (
          <MealCard key={m.key} meal={m} date={date} logged={logsOfDay.filter((l) => l.meal === m.meal)} />
        ))}
      </div>

      <div className="mt-4 space-y-3">
        <InfoNote>
          Valores aproximados (Tabela TACO e rótulos médios) — medidas caseiras variam. O app registra tudo como estimativa e usa sua média de peso e cintura para indicar ajustes. Este cardápio é uma referência geral, não substitui acompanhamento com nutricionista.
        </InfoNote>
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

function MealCard({ meal, date, logged }: { meal: PlanMeal; date: string; logged: FoodLog[] }) {
  const m = useMutate();
  const { toast } = useUi();
  const [selected, setSelected] = useState(meal.options[0].id);
  const [busy, setBusy] = useState(false);
  const option = meal.options.find((o) => o.id === selected) as PlanOption;
  const total = sumItems(option.items);
  const loggedLabel = logged[0]?.notes?.slice(PLAN_PREFIX.length).trim();

  const register = async () => {
    setBusy(true);
    try {
      await m.insert(
        "food_logs",
        option.items.map((i) => ({
          eaten_on: date,
          meal: meal.meal,
          name: i.name,
          quantity: i.qty,
          unit: i.unit,
          kcal: round(i.kcal, 1),
          protein_g: round(i.protein_g, 1),
          carbs_g: round(i.carbs_g, 1),
          fat_g: round(i.fat_g, 1),
          food_item_id: null,
          is_estimate: true,
          notes: `${PLAN_PREFIX} ${option.label}`,
        })),
      );
      toast(`${meal.title} registrado`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className={cn("p-3", logged.length > 0 && "border-accent/30")}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{meal.title}</p>
          <p className="text-[11px] text-subtle">{meal.when}</p>
        </div>
        {logged.length > 0 && (
          <Badge tone="green">
            <Check className="h-3 w-3" /> {loggedLabel ?? "registrado"}
          </Badge>
        )}
      </div>

      <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
        {meal.options.map((o) => (
          <button
            key={o.id}
            onClick={() => setSelected(o.id)}
            className={cn("whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium", selected === o.id ? "bg-fg text-bg" : "bg-surface-2 text-muted")}
          >
            {o.label}
          </button>
        ))}
      </div>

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

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="tabular text-xs text-muted">
          ~{Math.round(total.kcal)} kcal · {Math.round(total.protein_g)} g prot · {Math.round(total.carbs_g)} g carb · {Math.round(total.fat_g)} g gord
        </p>
        <Button size="sm" variant={logged.length ? "secondary" : "primary"} onClick={register} loading={busy}>
          <Plus className="h-3.5 w-3.5" /> {logged.length ? "Registrar de novo" : "Registrar"}
        </Button>
      </div>
    </Card>
  );
}
