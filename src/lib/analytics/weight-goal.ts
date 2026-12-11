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
