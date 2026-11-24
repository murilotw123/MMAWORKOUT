import type { LengthUnit, MetricKey, WeightUnit } from "./types";

export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;

export type UnitPrefs = { weight: WeightUnit; length: LengthUnit };
export const DEFAULT_UNITS: UnitPrefs = { weight: "kg", length: "cm" };

export function kgTo(kg: number, unit: WeightUnit): number {
  return unit === "lb" ? kg / KG_PER_LB : kg;
}
export function toKg(v: number, unit: WeightUnit): number {
  return unit === "lb" ? v * KG_PER_LB : v;
}
export function cmTo(cm: number, unit: LengthUnit): number {
  return unit === "in" ? cm / CM_PER_IN : cm;
}
export function toCm(v: number, unit: LengthUnit): number {
  return unit === "in" ? v * CM_PER_IN : v;
}

export function round(v: number, digits = 1): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export function fmtNum(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return round(v, digits).toLocaleString("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function fmtWeight(kg: number | null | undefined, u: UnitPrefs, digits = 1): string {
  if (kg === null || kg === undefined) return "—";
  return `${fmtNum(kgTo(kg, u.weight), digits)} ${u.weight}`;
}

export function fmtLength(cm: number | null | undefined, u: UnitPrefs, digits = 1): string {
  if (cm === null || cm === undefined) return "—";
  return `${fmtNum(cmTo(cm, u.length), digits)} ${u.length}`;
}

/** Tipo de grandeza de cada métrica corporal. */
export function metricKind(metric: MetricKey | string): "weight" | "length" | "percent" | "other" {
  if (metric === "weight") return "weight";
  if (metric === "body_fat") return "percent";
  if (["waist", "arm", "chest", "hip", "thigh", "calf", "height", "neck"].includes(metric)) return "length";
  return "other";
}

export function canonicalUnit(metric: MetricKey | string, customUnit?: string): string {
  const k = metricKind(metric);
  if (k === "weight") return "kg";
  if (k === "length") return "cm";
  if (k === "percent") return "%";
  return customUnit || "cm";
}

/** Converte valor canônico para a unidade de exibição. */
export function displayValue(metric: string, value: number, unit: string, u: UnitPrefs): number {
  const k = metricKind(metric);
  if (k === "weight") return kgTo(value, u.weight);
  if (k === "length" || (k === "other" && unit === "cm")) return cmTo(value, u.length);
  return value;
}

export function displayUnit(metric: string, unit: string, u: UnitPrefs): string {
  const k = metricKind(metric);
  if (k === "weight") return u.weight;
  if (k === "length" || (k === "other" && unit === "cm")) return u.length;
  return unit;
}

/** Converte valor digitado (unidade de exibição) para canônico. */
export function inputToCanonical(metric: string, value: number, unit: string, u: UnitPrefs): number {
  const k = metricKind(metric);
  if (k === "weight") return toKg(value, u.weight);
  if (k === "length" || (k === "other" && unit === "cm")) return toCm(value, u.length);
  return value;
}
