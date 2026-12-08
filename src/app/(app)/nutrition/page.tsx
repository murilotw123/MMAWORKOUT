"use client";
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardTitle, InfoNote, Segmented, cn } from "@/components/ui/primitives";
import { MEAL_PLAN, PLAN_GUIDELINES, PLAN_SOURCES, dailyRange, sumItems, type PlanMeal } from "@/lib/meal-plan";
import { fmtNum } from "@/lib/units";

const r50 = (n: number) => Math.round(n / 50) * 50;
const r5 = (n: number) => Math.round(n / 5) * 5;

export default function NutritionPage() {
  const [dayType, setDayType] = useState<"training" | "rest">("training");
  const training = dailyRange(true);
  const rest = dailyRange(false);
  const meals = MEAL_PLAN.filter((m) => dayType === "training" || !m.trainingOnly);

  return (
    <div>
      <PageHeader title="Alimentação" subtitle="Cardápio de 8 semanas em medidas caseiras." />

      <Card>
        <CardTitle>Seu cardápio · recomposição corporal</CardTitle>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="text-[11px] text-subtle">Dia de treino</p>
            <p className="tabular text-lg font-semibold">
              ~{r50(training.kcal[0])}–{r50(training.kcal[1])}
            </p>
            <p className="text-[11px] text-muted">
              kcal · {r5(training.protein[0])}–{r5(training.protein[1])} g proteína
            </p>
          </div>
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="text-[11px] text-subtle">Dia de descanso</p>
            <p className="tabular text-lg font-semibold">
              ~{r50(rest.kcal[0])}–{r50(rest.kcal[1])}
            </p>
            <p className="text-[11px] text-muted">
              kcal · {r5(rest.protein[0])}–{r5(rest.protein[1])} g proteína
            </p>
          </div>
        </div>
        <ul className="mt-3 space-y-1.5 text-xs leading-5 text-muted">
          {PLAN_GUIDELINES.map((g) => (
            <li key={g}>• {g}</li>
          ))}
        </ul>
      </Card>

      <Segmented
        value={dayType}
        onChange={setDayType}
        className="mt-3"
        options={[
          { value: "training", label: "Dia de treino" },
          { value: "rest", label: "Dia de descanso" },
        ]}
      />
      <p className="mt-1 text-[11px] text-subtle">Escolha uma opção por refeição — as opções de cada refeição têm totais parecidos.</p>

      <div className="mt-3 space-y-3">
        {meals.map((m) => (
          <MealCard key={m.key} meal={m} />
        ))}
      </div>

      <div className="mt-4 space-y-3">
        <InfoNote>
          Valores aproximados (Tabela TACO e rótulos médios) — medidas caseiras variam. Acompanhe a média de peso e a cintura em Evolução corporal para ajustar a cada 2 semanas. Referência geral, não substitui acompanhamento com nutricionista.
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

function MealCard({ meal }: { meal: PlanMeal }) {
  const [selected, setSelected] = useState(meal.options[0].id);
  const option = meal.options.find((o) => o.id === selected) ?? meal.options[0];
  const total = sumItems(option.items);

  return (
    <Card className="p-3">
      <p className="font-semibold">{meal.title}</p>
      <p className="text-[11px] text-subtle">{meal.when}</p>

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

      <p className="tabular mt-3 text-xs text-muted">
        ~{Math.round(total.kcal)} kcal · {Math.round(total.protein_g)} g prot · {Math.round(total.carbs_g)} g carb · {Math.round(total.fat_g)} g gord
      </p>
    </Card>
  );
}
