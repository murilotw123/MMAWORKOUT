"use client";
import { ChevronLeft, ChevronRight, Copy, Heart, MoreHorizontal, Plus, Utensils } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader, SubTabs } from "@/components/layout/page-header";
import { AddFoodSheet } from "@/components/nutrition/add-food-sheet";
import { Input, Label } from "@/components/ui/form";
import { Sheet, useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, ErrorState, InfoNote, PageLoading, ProgressBar } from "@/components/ui/primitives";
import { nutritionByDay } from "@/lib/analytics/nutrition";
import { useDataset, useMutate, useTable } from "@/lib/data/hooks";
import { addDays, formatDate, relativeDay, today } from "@/lib/dates";
import { MEAL_ORDER, mealLabel } from "@/lib/labels";
import { NUTRITION_TABS } from "@/lib/nav";
import type { FoodLog, MealTemplate, MealTemplateItem } from "@/lib/types";
import { fmtNum } from "@/lib/units";

export default function NutritionPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const templates = useTable("meal_templates", "name");
  const m = useMutate();
  const { toast, confirm } = useUi();
  const [date, setDate] = useState(today());
  const [add, setAdd] = useState<{ open: boolean; meal: string; edit?: FoodLog | null }>({ open: false, meal: "breakfast" });
  const [customMeal, setCustomMeal] = useState(false);
  const [mealMenu, setMealMenu] = useState<string | null>(null);
  const [favOpen, setFavOpen] = useState<string | null>(null);

  const dayLogs = useMemo(() => (ds?.foodLogs ?? []).filter((f) => f.eaten_on === date).sort((a, b) => a.created_at.localeCompare(b.created_at)), [ds, date]);

  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;

  const p = ds.profile;
  const totals = nutritionByDay(dayLogs).get(date);
  const meals = [...MEAL_ORDER, ...[...new Set(dayLogs.map((l) => l.meal))].filter((x) => !MEAL_ORDER.includes(x))];
  const pMin = p?.protein_target_min_g ?? null;
  const pMax = p?.protein_target_max_g ?? null;

  const copyFromYesterday = async (meal: string) => {
    const src = ds.foodLogs.filter((f) => f.eaten_on === addDays(date, -1) && f.meal === meal);
    if (!src.length) return toast("Nada registrado nessa refeição no dia anterior.", "info");
    try {
      await m.insert(
        "food_logs",
        src.map((s) => ({ eaten_on: date, meal, name: s.name, quantity: s.quantity, unit: s.unit, kcal: s.kcal, protein_g: s.protein_g, carbs_g: s.carbs_g, fat_g: s.fat_g, food_item_id: s.food_item_id, is_estimate: s.is_estimate, notes: null })),
      );
      toast(`${src.length} item(ns) copiados`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  const saveFavorite = async (meal: string) => {
    const items = dayLogs.filter((l) => l.meal === meal);
    if (!items.length) return toast("Refeição vazia.", "info");
    const name = window.prompt("Nome da refeição favorita:", `${mealLabel(meal)} padrão`);
    if (!name) return;
    const payload: MealTemplateItem[] = items.map((i) => ({ name: i.name, quantity: Number(i.quantity), unit: i.unit, kcal: i.kcal, protein_g: i.protein_g, carbs_g: i.carbs_g, fat_g: i.fat_g, is_estimate: i.is_estimate, food_item_id: i.food_item_id }));
    try {
      await m.insert("meal_templates", { name, meal, items: payload });
      toast("Refeição favorita salva");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  const applyFavorite = async (tpl: MealTemplate, meal: string) => {
    try {
      await m.insert(
        "food_logs",
        tpl.items.map((i) => ({ eaten_on: date, meal, name: i.name, quantity: i.quantity, unit: i.unit, kcal: i.kcal, protein_g: i.protein_g, carbs_g: i.carbs_g, fat_g: i.fat_g, food_item_id: i.food_item_id, is_estimate: i.is_estimate, notes: null })),
      );
      toast(`${tpl.name} adicionada`);
      setFavOpen(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  return (
    <div>
      <PageHeader title="Alimentação" subtitle={p?.nutrition_phase === "observation" ? "Fase de observação: registre sem impor déficit." : undefined} />
      <SubTabs tabs={NUTRITION_TABS} />

      <div className="mb-3 flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => setDate(addDays(date, -1))} aria-label="Dia anterior">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="relative flex-1 text-center">
          <p className="text-sm font-semibold">{relativeDay(date)}</p>
          <p className="text-xs text-subtle">{formatDate(date, { withWeekday: true, withYear: true })}</p>
          <input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} className="absolute inset-0 opacity-0" aria-label="Escolher data" />
        </div>
        <Button variant="ghost" size="icon" onClick={() => setDate(addDays(date, 1))} disabled={date >= today()} aria-label="Próximo dia">
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      <Card>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div>
            <p className="tabular text-xl font-semibold">{totals ? Math.round(totals.kcal) : "—"}</p>
            <p className="text-[10px] uppercase tracking-wide text-subtle">kcal</p>
          </div>
          <div>
            <p className="tabular text-xl font-semibold text-accent">{totals ? Math.round(totals.protein) : "—"}</p>
            <p className="text-[10px] uppercase tracking-wide text-subtle">Prot. g</p>
          </div>
          <div>
            <p className="tabular text-xl font-semibold">{totals ? Math.round(totals.carbs) : "—"}</p>
            <p className="text-[10px] uppercase tracking-wide text-subtle">Carb. g</p>
          </div>
          <div>
            <p className="tabular text-xl font-semibold">{totals ? Math.round(totals.fat) : "—"}</p>
            <p className="text-[10px] uppercase tracking-wide text-subtle">Gord. g</p>
          </div>
        </div>
        {pMin && (
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-muted">Proteína</span>
              <span className="tabular">
                {totals ? Math.round(totals.protein) : 0} / {pMin}–{pMax ?? pMin} g
              </span>
            </div>
            <ProgressBar value={totals ? (totals.protein / pMin) * 100 : 0} tone={totals && totals.protein >= pMin ? "green" : "neutral"} />
          </div>
        )}
        {p?.calorie_target_kcal ? (
          <p className="mt-2 text-xs text-muted">Meta calórica definida por você: {p.calorie_target_kcal} kcal</p>
        ) : (
          <p className="mt-2 text-[11px] text-subtle">Sem meta calórica: ela só deve ser definida após dados suficientes de ingestão e peso (veja Resumo).</p>
        )}
        {totals && (totals.missingKcal > 0 || totals.missingProtein > 0) && (
          <div className="mt-2">
            <InfoNote tone="yellow">
              {totals.missingKcal} item(ns) sem calorias e {totals.missingProtein} sem proteína informadas — os totais acima consideram apenas valores informados.
            </InfoNote>
          </div>
        )}
      </Card>

      <div className="mt-3 space-y-3">
        {meals.map((meal) => {
          const items = dayLogs.filter((l) => l.meal === meal);
          const kcal = items.reduce((s, i) => s + Number(i.kcal ?? 0), 0);
          const prot = items.reduce((s, i) => s + Number(i.protein_g ?? 0), 0);
          return (
            <Card key={meal} className="p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold">{mealLabel(meal)}</p>
                  {items.length > 0 && <p className="tabular text-xs text-muted">{Math.round(kcal)} kcal · {Math.round(prot)} g proteína</p>}
                </div>
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setMealMenu(meal)} aria-label="Mais opções">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setAdd({ open: true, meal, edit: null })}>
                    <Plus className="h-4 w-4" /> Adicionar
                  </Button>
                </div>
              </div>
              {items.length > 0 && (
                <div className="mt-2 divide-y divide-line/60">
                  {items.map((i) => (
                    <button key={i.id} onClick={() => setAdd({ open: true, meal, edit: i })} className="flex w-full items-center gap-2 py-2 text-left">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">
                          {i.name} {i.is_estimate && <Badge tone="yellow">estimado</Badge>}
                        </p>
                        <p className="text-[11px] text-subtle">
                          {fmtNum(Number(i.quantity))} {i.unit} · P {i.protein_g ?? "?"} · C {i.carbs_g ?? "?"} · G {i.fat_g ?? "?"}
                        </p>
                      </div>
                      <span className="tabular text-sm text-muted">{i.kcal !== null ? `${Math.round(Number(i.kcal))}` : "—"}</span>
                    </button>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {customMeal ? (
        <CustomMealInput
          onCancel={() => setCustomMeal(false)}
          onCreate={(name) => {
            setCustomMeal(false);
            setAdd({ open: true, meal: name, edit: null });
          }}
        />
      ) : (
        <Button variant="outline" className="mt-3 w-full" onClick={() => setCustomMeal(true)}>
          <Utensils className="h-4 w-4" /> Refeição personalizada
        </Button>
      )}

      <AddFoodSheet open={add.open} onClose={() => setAdd({ ...add, open: false })} date={date} meal={add.meal} recent={ds.foodLogs} edit={add.edit} />

      <Sheet open={!!mealMenu} onClose={() => setMealMenu(null)} title={mealMenu ? mealLabel(mealMenu) : ""}>
        {mealMenu && (
          <div className="space-y-2">
            <Button variant="secondary" className="w-full justify-start" onClick={() => { const x = mealMenu; setMealMenu(null); copyFromYesterday(x); }}>
              <Copy className="h-4 w-4" /> Copiar do dia anterior
            </Button>
            <Button variant="secondary" className="w-full justify-start" onClick={() => { const x = mealMenu; setMealMenu(null); setFavOpen(x); }}>
              <Heart className="h-4 w-4" /> Usar refeição favorita
            </Button>
            <Button variant="secondary" className="w-full justify-start" onClick={() => { const x = mealMenu; setMealMenu(null); saveFavorite(x); }}>
              <Heart className="h-4 w-4" /> Salvar esta refeição como favorita
            </Button>
          </div>
        )}
      </Sheet>

      <Sheet open={!!favOpen} onClose={() => setFavOpen(null)} title="Refeições favoritas">
        {(templates.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">Nenhuma favorita. Monte uma refeição e use “Salvar como favorita”.</p>
        ) : (
          <div className="divide-y divide-line/60">
            {(templates.data ?? []).map((tpl) => (
              <div key={tpl.id} className="flex items-center gap-2 py-3">
                <button className="min-w-0 flex-1 text-left" onClick={() => favOpen && applyFavorite(tpl, favOpen)}>
                  <p className="text-sm font-medium">{tpl.name}</p>
                  <p className="truncate text-xs text-muted">{tpl.items.map((i) => i.name).join(", ")}</p>
                </button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (await confirm({ title: "Excluir favorita?", confirmLabel: "Excluir", danger: true })) {
                      await m.remove("meal_templates", tpl.id).then(() => toast("Excluída")).catch((e) => toast(e.message, "error"));
                    }
                  }}
                >
                  Excluir
                </Button>
              </div>
            ))}
          </div>
        )}
      </Sheet>
    </div>
  );
}

function CustomMealInput({ onCancel, onCreate }: { onCancel: () => void; onCreate: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <Card className="mt-3 space-y-2">
      <Label>Nome da refeição</Label>
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ex.: Pré-treino, Pós-luta" autoFocus />
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onCancel}>
          Cancelar
        </Button>
        <Button className="flex-1" disabled={!name.trim()} onClick={() => onCreate(name.trim())}>
          Adicionar alimento
        </Button>
      </div>
    </Card>
  );
}
