import { addDays, dateRange, today } from "../dates";
import type { FoodLog, Profile, WaterLog } from "../types";
import { mean, sum, trend, type Point } from "./stats";

export type DayNutrition = {
  date: string;
  entries: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** itens sem calorias informadas */
  missingKcal: number;
  missingProtein: number;
  estimatedItems: number;
};

export function nutritionByDay(logs: FoodLog[]): Map<string, DayNutrition> {
  const map = new Map<string, DayNutrition>();
  for (const l of logs) {
    const d = map.get(l.eaten_on) ?? { date: l.eaten_on, entries: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, missingKcal: 0, missingProtein: 0, estimatedItems: 0 };
    d.entries++;
    if (l.kcal === null) d.missingKcal++;
    else d.kcal += Number(l.kcal);
    if (l.protein_g === null) d.missingProtein++;
    else d.protein += Number(l.protein_g);
    d.carbs += Number(l.carbs_g ?? 0);
    d.fat += Number(l.fat_g ?? 0);
    if (l.is_estimate) d.estimatedItems++;
    map.set(l.eaten_on, d);
  }
  return map;
}

export type NutritionSummary = {
  daysInPeriod: number;
  daysLogged: number;
  coveragePct: number;
  avgKcal: number | null;
  avgProtein: number | null;
  avgCarbs: number | null;
  avgFat: number | null;
  daysProteinOnTarget: number;
  incompleteDays: number;
  estimatedShare: number;
  macroSplit: { protein: number; carbs: number; fat: number } | null;
  notes: string[];
};

/**
 * Médias consideram SOMENTE dias com registro. Dias sem registro são dados ausentes,
 * não "zero calorias".
 */
export function nutritionSummary(logs: FoodLog[], from: string, to: string, profile: Profile | null): NutritionSummary {
  const byDay = nutritionByDay(logs.filter((l) => l.eaten_on >= from && l.eaten_on <= to));
  const days = [...byDay.values()];
  const daysInPeriod = dateRange(from, to).length;
  const completeKcal = days.filter((d) => d.missingKcal === 0);
  const completeProt = days.filter((d) => d.missingProtein === 0);
  const avgKcal = mean(completeKcal.map((d) => d.kcal));
  const avgProtein = mean(completeProt.map((d) => d.protein));
  const avgCarbs = mean(days.map((d) => d.carbs));
  const avgFat = mean(days.map((d) => d.fat));
  const pMin = profile?.protein_target_min_g ?? null;
  const daysProteinOnTarget = pMin ? completeProt.filter((d) => d.protein >= pMin).length : 0;
  const totalItems = sum(days.map((d) => d.entries));
  const estimatedShare = totalItems ? sum(days.map((d) => d.estimatedItems)) / totalItems : 0;

  let macroSplit: NutritionSummary["macroSplit"] = null;
  if (avgProtein !== null && avgCarbs !== null && avgFat !== null) {
    const pk = avgProtein * 4;
    const ck = avgCarbs * 4;
    const fk = avgFat * 9;
    const tot = pk + ck + fk;
    if (tot > 0) macroSplit = { protein: (pk / tot) * 100, carbs: (ck / tot) * 100, fat: (fk / tot) * 100 };
  }

  const notes: string[] = [];
  if (!days.length) notes.push("Nenhuma refeição registrada no período.");
  else {
    notes.push(`Médias calculadas apenas com os ${days.length} dia(s) registrados; dias sem registro não contam como zero.`);
    const incomplete = days.length - completeKcal.length;
    if (incomplete) notes.push(`${incomplete} dia(s) têm itens sem calorias informadas e foram excluídos da média calórica.`);
    if (estimatedShare > 0.25) notes.push(`${Math.round(estimatedShare * 100)}% dos itens foram marcados como estimativa.`);
  }

  return {
    daysInPeriod,
    daysLogged: days.length,
    coveragePct: (days.length / daysInPeriod) * 100,
    avgKcal,
    avgProtein,
    avgCarbs,
    avgFat,
    daysProteinOnTarget,
    incompleteDays: days.length - completeKcal.length,
    estimatedShare,
    macroSplit,
    notes,
  };
}

export type MaintenanceEstimate = {
  status: "insufficient" | "estimated";
  maintenanceKcal: number | null;
  suggestedRange: [number, number] | null;
  reasons: string[];
  basis: string;
};

/**
 * Estimativa de calorias de manutenção a partir de dados reais:
 * manutenção ≈ ingestão média − (variação de peso diária × 7700 kcal/kg).
 * Exige ≥ 14 dias com registro completo e ≥ 8 pesagens cobrindo ≥ 14 dias nos últimos 28 dias.
 * A sugestão de meta é moderada (déficit de 10–15%), nunca agressiva, e só é aplicada se o usuário confirmar.
 */
export function estimateMaintenance(logs: FoodLog[], weightPoints: Point[], asOf = today()): MaintenanceEstimate {
  const from = addDays(asOf, -27);
  const byDay = [...nutritionByDay(logs.filter((l) => l.eaten_on >= from && l.eaten_on <= asOf)).values()].filter((d) => d.missingKcal === 0 && d.entries >= 2);
  const wp = weightPoints.filter((p) => p.date >= from && p.date <= asOf);
  const t = trend(wp, { minPoints: 8, minSpanDays: 14 });
  const reasons: string[] = [];
  if (byDay.length < 14) reasons.push(`Dias com alimentação completa nos últimos 28 dias: ${byDay.length} (mínimo 14).`);
  if (t.status === "insufficient") reasons.push(`Pesagens: ${t.n} em ${t.spanDays} dias (mínimo 8 cobrindo 14 dias).`);
  if (reasons.length) {
    return { status: "insufficient", maintenanceKcal: null, suggestedRange: null, reasons, basis: "Ainda não há dados suficientes para estimar as calorias de manutenção. Continue registrando sem impor déficit." };
  }
  const avgIntake = mean(byDay.map((d) => d.kcal))!;
  const kgPerDay = (t.perWeek ?? 0) / 7;
  const maintenance = Math.round((avgIntake - kgPerDay * 7700) / 10) * 10;
  const suggestedRange: [number, number] = [Math.round((maintenance * 0.85) / 10) * 10, Math.round((maintenance * 0.9) / 10) * 10];
  return {
    status: "estimated",
    maintenanceKcal: maintenance,
    suggestedRange,
    reasons: [],
    basis: `Ingestão média de ${Math.round(avgIntake)} kcal em ${byDay.length} dias e variação de peso de ${(t.perWeek ?? 0).toFixed(2)} kg/semana. É uma ESTIMATIVA: erros de registro afetam o resultado.`,
  };
}

export function waterByDay(water: WaterLog[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const w of water) m.set(w.logged_on, (m.get(w.logged_on) ?? 0) + w.amount_ml);
  return m;
}
