import { addDays, diffDays, today } from "../dates";
import type { BodyMeasurement, MetricKey, Profile } from "../types";
import { movingAverage, trend, windowMean, type Point, type Trend } from "./stats";

export type Latest = {
  value: number;
  date: string;
  isEstimate: boolean;
  method: string | null;
} | null;

export function metricPoints(ms: BodyMeasurement[], metric: MetricKey, opts: { includeEstimates?: boolean; customName?: string } = {}): Point[] {
  return ms
    .filter((m) => m.metric === metric && (opts.includeEstimates || !m.is_estimate) && (!opts.customName || m.custom_name === opts.customName))
    .map((m) => ({ date: m.measured_on, value: Number(m.value) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Último valor: prioriza medições reais; cai para estimativas apenas se não houver medições. */
export function latestMetric(ms: BodyMeasurement[], metric: MetricKey): Latest {
  const sorted = ms
    .filter((m) => m.metric === metric)
    .sort((a, b) => b.measured_on.localeCompare(a.measured_on) || b.created_at.localeCompare(a.created_at));
  const real = sorted.find((m) => !m.is_estimate);
  const pick = real ?? sorted[0];
  if (!pick) return null;
  return { value: Number(pick.value), date: pick.measured_on, isEstimate: pick.is_estimate, method: pick.method };
}

export type WeightSummary = {
  latest: Latest;
  avg7: { value: number | null; n: number };
  avg7Prev: { value: number | null; n: number };
  trend: Trend;
  series: Point[];
  moving: (Point & { n: number })[];
};

export function weightSummary(ms: BodyMeasurement[], asOf = today()): WeightSummary {
  const pts = metricPoints(ms, "weight");
  return {
    latest: latestMetric(ms, "weight"),
    avg7: windowMean(pts, addDays(asOf, -6), asOf),
    avg7Prev: windowMean(pts, addDays(asOf, -13), addDays(asOf, -7)),
    trend: trend(pts, { minPoints: 5, minSpanDays: 10, stableBand: 0.1 }),
    series: pts,
    moving: movingAverage(pts, 7, 3),
  };
}

export type LeanMass = {
  value: number;
  isEstimate: true;
  basis: string;
  weightDate: string;
  bfDate: string;
} | null;

/**
 * Massa magra estimada = peso × (1 − %gordura). Sempre uma ESTIMATIVA.
 * Só é calculada se peso e % de gordura forem medições reais feitas com até 7 dias de distância.
 */
export function leanMass(ms: BodyMeasurement[]): LeanMass {
  const bf = ms.filter((m) => m.metric === "body_fat" && !m.is_estimate).sort((a, b) => b.measured_on.localeCompare(a.measured_on))[0];
  if (!bf) return null;
  const weights = ms.filter((m) => m.metric === "weight" && !m.is_estimate);
  const near = weights
    .map((w) => ({ w, d: Math.abs(diffDays(w.measured_on, bf.measured_on)) }))
    .filter((x) => x.d <= 7)
    .sort((a, b) => a.d - b.d)[0];
  if (!near) return null;
  const value = Number(near.w.value) * (1 - Number(bf.value) / 100);
  return {
    value,
    isEstimate: true,
    basis: `Peso de ${near.w.measured_on} × (1 − ${bf.value}% de gordura medida em ${bf.measured_on}${bf.method ? `, método: ${bf.method}` : ""}).`,
    weightDate: near.w.measured_on,
    bfDate: bf.measured_on,
  };
}

export type BodyFatProgress = {
  start: number | null;
  startIsEstimate: boolean;
  current: number | null;
  currentIsEstimate: boolean;
  target: number | null;
  pct: number | null;
  note: string;
};

export function bodyFatProgress(ms: BodyMeasurement[], profile: Profile | null): BodyFatProgress {
  const target = profile?.target_body_fat_pct ?? null;
  const all = ms.filter((m) => m.metric === "body_fat").sort((a, b) => a.measured_on.localeCompare(b.measured_on));
  // Ponto de partida: primeira medição real; estimativas só se não houver nenhuma medição.
  const first = all.find((m) => !m.is_estimate) ?? all[0];
  const current = latestMetric(ms, "body_fat");
  const start = first ? Number(first.value) : profile?.estimated_body_fat_pct ?? null;
  const startIsEstimate = first ? first.is_estimate : true;
  let pct: number | null = null;
  if (start !== null && current && target !== null && start !== target) {
    pct = Math.max(0, Math.min(100, ((start - current.value) / (start - target)) * 100));
  }
  let note = "";
  if (!current) note = "Nenhum percentual de gordura registrado.";
  else if (current.isEstimate) note = "O valor atual é uma estimativa — registre uma medição (bioimpedância, dobras ou DEXA) para acompanhar com mais confiança.";
  else if (startIsEstimate) note = "O ponto de partida é uma estimativa; o progresso é aproximado.";
  else note = "Baseado em medições registradas. Métodos diferentes não são diretamente comparáveis.";
  return { start, startIsEstimate, current: current?.value ?? null, currentIsEstimate: current?.isEstimate ?? true, target, pct, note };
}

/** Peso-alvo derivado (estimativa) mantendo a massa magra atual — apenas referência. */
export function derivedTargetWeight(lean: LeanMass, targetBf: number | null): number | null {
  if (!lean || !targetBf) return null;
  return lean.value / (1 - targetBf / 100);
}
