import { addDays, diffDays, today } from "../dates";
import type { Goal } from "../types";
import { metricPoints } from "./body";
import type { Dataset } from "./dataset";
import { nutritionByDay } from "./nutrition";
import { mean, nonNull, windowMean } from "./stats";

/** Valor atual de uma meta calculado a partir dos dados reais. null = sem dados. */
export function autoGoalValue(goal: Goal, ds: Dataset, asOf = today()): { value: number | null; basis: string } {
  const from7 = addDays(asOf, -6);
  switch (goal.metric) {
    case "weight": {
      const w = windowMean(metricPoints(ds.measurements, "weight"), from7, asOf);
      return { value: w.n >= 3 ? w.value : null, basis: w.n >= 3 ? `Média de ${w.n} pesagens nos últimos 7 dias.` : "Menos de 3 pesagens nos últimos 7 dias." };
    }
    case "body_fat":
    case "waist": {
      const pts = metricPoints(ds.measurements, goal.metric);
      const last = pts[pts.length - 1];
      return { value: last?.value ?? null, basis: last ? `Última medição real em ${last.date}.` : "Sem medições reais registradas." };
    }
    case "protein_avg": {
      const days = [...nutritionByDay(ds.foodLogs.filter((f) => f.eaten_on >= from7 && f.eaten_on <= asOf)).values()].filter((d) => d.missingProtein === 0);
      const v = mean(days.map((d) => d.protein));
      return { value: v, basis: days.length ? `Média de ${days.length} dia(s) registrados.` : "Sem registros de proteína nos últimos 7 dias." };
    }
    case "sleep_avg": {
      const v = mean(nonNull(ds.recovery.filter((r) => r.logged_on >= from7 && r.logged_on <= asOf).map((r) => r.sleep_hours)).map(Number));
      return { value: v, basis: v === null ? "Sem registros de sono nos últimos 7 dias." : "Média dos últimos 7 dias." };
    }
    case "strength_sessions_week":
      return { value: ds.sessions.filter((s) => s.performed_on >= from7 && s.performed_on <= asOf).length, basis: "Treinos de musculação nos últimos 7 dias." };
    case "fight_sessions_week":
      return { value: ds.fights.filter((s) => s.performed_on >= from7 && s.performed_on <= asOf).length, basis: "Sessões de luta nos últimos 7 dias." };
    case "food_logged_days": {
      const days = new Set(ds.foodLogs.filter((f) => f.eaten_on >= goal.start_date && f.eaten_on <= asOf).map((f) => f.eaten_on));
      return { value: days.size, basis: `Dias com alimentação registrada desde ${goal.start_date}.` };
    }
    case "waist_measured": {
      const n = ds.measurements.filter((m) => m.metric === "waist" && !m.is_estimate && m.measured_on >= goal.start_date).length;
      return { value: n, basis: `Medições reais de cintura desde ${goal.start_date}.` };
    }
    default:
      return { value: goal.current_value, basis: "Atualizado manualmente." };
  }
}

export function goalProgress(goal: Goal, current: number | null): number | null {
  if (current === null || goal.target_value === null) return null;
  const start = goal.start_value;
  if (goal.direction === "maintain") {
    return Math.abs(current - goal.target_value) <= Math.abs(goal.target_value) * 0.02 ? 100 : 50;
  }
  if (start === null || start === goal.target_value) return current === goal.target_value ? 100 : null;
  const p = ((current - start) / (goal.target_value - start)) * 100;
  return Math.max(0, Math.min(100, p));
}

export function goalTimeElapsed(goal: Goal, asOf = today()): number {
  const total = diffDays(goal.start_date, goal.due_date);
  if (total <= 0) return 100;
  return Math.max(0, Math.min(100, (diffDays(goal.start_date, asOf) / total) * 100));
}

export function isGoalReached(goal: Goal, current: number | null): boolean {
  if (current === null || goal.target_value === null) return false;
  if (goal.direction === "increase") return current >= goal.target_value;
  if (goal.direction === "decrease") return current <= goal.target_value;
  return Math.abs(current - goal.target_value) <= Math.abs(goal.target_value) * 0.02;
}
