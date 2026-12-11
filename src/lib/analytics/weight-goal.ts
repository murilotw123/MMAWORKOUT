import { addDays, today } from "../dates";
import type { BodyMeasurement } from "../types";
import { weightSummary } from "./body";

export type WeightGoalStatus = {
  current: number | null;
  /** origem do valor atual */
  basis: "avg7" | "latest" | "estimate" | "none";
  remaining: number | null;
  /** semanas estimadas no ritmo de 0,5 e 0,3 kg/semana */
  weeks: [number, number] | null;
  eta: [string, string] | null;
  perWeek: number | null;
  pace: "insufficient" | "on_track" | "slow" | "too_fast" | "gaining" | "reached";
  message: string;
};

/**
 * Situação rumo ao peso-alvo, usando somente pesagens registradas.
 * Ritmo calculado pela tendência das pesagens reais (mín. 5 em 10+ dias).
 */
export function weightGoalStatus(ms: BodyMeasurement[], target: number, asOf = today()): WeightGoalStatus {
  const ws = weightSummary(ms, asOf);
  let current: number | null = null;
  let basis: WeightGoalStatus["basis"] = "none";
  if (ws.avg7.n >= 3 && ws.avg7.value !== null) {
    current = ws.avg7.value;
    basis = "avg7";
  } else if (ws.latest) {
    current = ws.latest.value;
    basis = ws.latest.isEstimate ? "estimate" : "latest";
  }
  if (current === null) {
    return { current, basis, remaining: null, weeks: null, eta: null, perWeek: null, pace: "insufficient", message: "Registre seu peso (de manhã, em jejum) 3–4x por semana para acompanhar o caminho até a meta." };
  }
  const remaining = Math.max(0, current - target);
  const perWeek = ws.trend.status === "insufficient" ? null : ws.trend.perWeek;
  if (remaining <= 0.1) {
    return { current, basis, remaining: 0, weeks: [0, 0], eta: null, perWeek, pace: "reached", message: "Meta atingida! Mantenha o cardápio e proteja a força até a competição." };
  }
  const weeks: [number, number] = [Math.ceil(remaining / 0.5), Math.ceil(remaining / 0.3)];
  const eta: [string, string] = [addDays(asOf, weeks[0] * 7), addDays(asOf, weeks[1] * 7)];
  let pace: WeightGoalStatus["pace"] = "insufficient";
  let message = "Ainda não há pesagens suficientes para medir o ritmo (mínimo 5 em 10 dias).";
  if (perWeek !== null) {
    if (perWeek > 0.1) {
      pace = "gaining";
      message = "O peso médio está subindo. Revise porções e a refeição livre; se continuar por 2 semanas, tire 1 porção de carboidrato por dia.";
    } else if (perWeek > -0.2) {
      pace = "slow";
      message = "Ritmo lento. Se seguir assim por 2 semanas, tire 1 porção de carboidrato por dia.";
    } else if (perWeek < -0.75) {
      pace = "too_fast";
      message = "Caindo rápido demais — risco de perder força. Volte 1 porção de carboidrato por dia.";
    } else {
      pace = "on_track";
      message = "No ritmo certo. Mantenha o cardápio.";
    }
  }
  return { current, basis, remaining, weeks, eta, perWeek, pace, message };
}

export type DeadlinePlan = {
  startDate: string;
  dueDate: string;
  startWeight: number;
  target: number;
  weeksTotal: number;
  weeksLeft: number;
  expectedToday: number;
  /** diferença entre atual e esperado (positivo = atrasado) */
  gap: number | null;
  neededPerWeek: number | null;
  status: "no_data" | "ahead" | "on_plan" | "behind" | "risky" | "done";
  checkpoints: { date: string; weight: number; week: number }[];
  message: string;
};

/**
 * Plano com prazo: perda linear do peso inicial até o alvo na data final,
 * com metas semanais. Compara a média de 7 dias atual com o esperado para hoje.
 */
export function deadlinePlan(startWeight: number, startDate: string, dueDate: string, target: number, current: number | null, asOf = today()): DeadlinePlan {
  const totalDays = Math.max(1, Math.round((Date.parse(dueDate) - Date.parse(startDate)) / 86_400_000));
  const elapsed = Math.min(totalDays, Math.max(0, Math.round((Date.parse(asOf) - Date.parse(startDate)) / 86_400_000)));
  const daysLeft = Math.max(0, totalDays - elapsed);
  const weeksTotal = Math.round(totalDays / 7);
  const weeksLeft = Math.round((daysLeft / 7) * 10) / 10;
  const expectedToday = startWeight - (startWeight - target) * (elapsed / totalDays);
  const checkpoints = Array.from({ length: Math.max(1, Math.ceil(totalDays / 7)) }, (_, i) => {
    const d = Math.min(totalDays, (i + 1) * 7);
    return { week: i + 1, date: addDays(startDate, d), weight: Math.round((startWeight - (startWeight - target) * (d / totalDays)) * 10) / 10 };
  });
  const base = { startDate, dueDate, startWeight, target, weeksTotal, weeksLeft, expectedToday, checkpoints };
  if (current === null) {
    return { ...base, gap: null, neededPerWeek: null, status: "no_data", message: "Registre o peso 3–4x por semana (de manhã, em jejum) para acompanhar o prazo." };
  }
  const gap = current - expectedToday;
  const remaining = current - target;
  if (remaining <= 0.1) return { ...base, gap, neededPerWeek: 0, status: "done", message: "Meta atingida! Mantenha o cardápio até a competição." };
  const neededPerWeek = daysLeft > 0 ? remaining / (daysLeft / 7) : remaining;
  if (neededPerWeek > 0.8 || daysLeft === 0) {
    return { ...base, gap, neededPerWeek, status: "risky", message: `Para bater o prazo seria preciso perder ${neededPerWeek.toFixed(1)} kg/semana — arriscado para força e rendimento. Considere estender o prazo ou competir no Pena (até 70 kg com kimono).` };
  }
  if (gap > 0.4) return { ...base, gap, neededPerWeek, status: "behind", message: `${gap.toFixed(1)} kg acima do esperado para hoje. Tire 1 porção de carboidrato por dia (ex.: 1 pão ou 3 colheres de arroz) e capriche no cardio leve de sex–dom. Nunca abaixo de ~1.700 kcal.` };
  if (gap < -0.6) return { ...base, gap, neededPerWeek, status: "ahead", message: `${Math.abs(gap).toFixed(1)} kg abaixo do esperado — adiantado. Se a força ou o gás caírem, volte 1 porção de carboidrato por dia.` };
  return { ...base, gap, neededPerWeek, status: "on_plan", message: "Dentro do plano. Mantenha o cardápio." };
}
