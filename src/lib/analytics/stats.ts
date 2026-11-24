import { addDays, diffDays } from "../dates";

export type Point = { date: string; value: number };

export function mean(xs: number[]): number | null {
  if (!xs.length) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}

export function nonNull<T>(xs: (T | null | undefined)[]): T[] {
  return xs.filter((x): x is T => x !== null && x !== undefined);
}

/** Agrupa vários valores no mesmo dia em sua média. */
export function dailyMean(points: Point[]): Point[] {
  const map = new Map<string, number[]>();
  for (const p of points) {
    const arr = map.get(p.date) ?? [];
    arr.push(p.value);
    map.set(p.date, arr);
  }
  return [...map.entries()]
    .map(([date, vals]) => ({ date, value: mean(vals)! }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Média móvel por janela de calendário: para cada dia com registro, a média dos
 * registros nos últimos `windowDays` dias (inclusive). Exige `minPoints` registros
 * na janela para emitir um valor — um único peso nunca vira tendência.
 */
export function movingAverage(points: Point[], windowDays = 7, minPoints = 3): (Point & { n: number })[] {
  const daily = dailyMean(points);
  const out: (Point & { n: number })[] = [];
  for (const p of daily) {
    const start = addDays(p.date, -(windowDays - 1));
    const win = daily.filter((q) => q.date >= start && q.date <= p.date);
    if (win.length >= minPoints) out.push({ date: p.date, value: mean(win.map((w) => w.value))!, n: win.length });
  }
  return out;
}

/** Média dos registros entre from e to (diários agregados). */
export function windowMean(points: Point[], from: string, to: string): { value: number | null; n: number } {
  const win = dailyMean(points).filter((p) => p.date >= from && p.date <= to);
  return { value: mean(win.map((w) => w.value)), n: win.length };
}

/** Regressão linear simples: inclinação em unidades/dia. */
export function linearSlope(points: Point[]): number | null {
  if (points.length < 2) return null;
  const x0 = points[0].date;
  const xs = points.map((p) => diffDays(x0, p.date));
  const ys = points.map((p) => p.value);
  const mx = mean(xs)!;
  const my = mean(ys)!;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  if (den === 0) return null;
  return num / den;
}

export type Trend = {
  status: "insufficient" | "up" | "down" | "stable";
  /** Variação estimada por semana (unidades da métrica). */
  perWeek: number | null;
  n: number;
  spanDays: number;
  reason: string;
};

/**
 * Tendência confiável: exige ao menos `minPoints` dias com registro cobrindo
 * pelo menos `minSpanDays` dias. `stableBand` é a variação semanal considerada estável.
 */
export function trend(points: Point[], opts: { minPoints?: number; minSpanDays?: number; stableBand?: number } = {}): Trend {
  const { minPoints = 4, minSpanDays = 10, stableBand = 0.1 } = opts;
  const daily = dailyMean(points);
  const n = daily.length;
  const spanDays = n ? diffDays(daily[0].date, daily[n - 1].date) : 0;
  if (n < minPoints || spanDays < minSpanDays) {
    return {
      status: "insufficient",
      perWeek: null,
      n,
      spanDays,
      reason: `Dados insuficientes: ${n} registro(s) em ${spanDays} dia(s). São necessários ao menos ${minPoints} registros cobrindo ${minSpanDays} dias.`,
    };
  }
  const slope = linearSlope(daily)!;
  const perWeek = slope * 7;
  const status = Math.abs(perWeek) <= stableBand ? "stable" : perWeek > 0 ? "up" : "down";
  return { status, perWeek, n, spanDays, reason: `Baseado em ${n} registros ao longo de ${spanDays} dias (regressão linear).` };
}
