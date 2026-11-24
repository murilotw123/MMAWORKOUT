"use client";
import { fetchAll, fetchProfile } from "./data/fetch";
import { getSupabase } from "./supabase/client";

export const EXPORT_TABLES = [
  "body_measurements", "progress_photos", "exercises", "workout_templates", "template_exercises", "workout_sessions",
  "workout_sets", "fight_sessions", "competitions", "food_items", "food_logs", "meal_templates", "water_logs",
  "supplements", "supplement_logs", "recovery_logs", "cardio_sessions", "daily_checkins", "goals", "goal_updates",
  "reports", "calendar_events", "ai_messages", "audit_log",
] as const;

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportJson() {
  const sb = getSupabase();
  const profile = await fetchProfile(sb);
  const data: Record<string, unknown> = { exported_at: new Date().toISOString(), app: "PROJECT 15", units: "métricas (kg, cm, %, ml, km, min)", profile };
  for (const t of EXPORT_TABLES) data[t] = await fetchAll(sb, t);
  download(`project15-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), "application/json");
}

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function exportCsv(table: string) {
  const rows = await fetchAll<Record<string, unknown>>(getSupabase(), table);
  if (!rows.length) throw new Error("Tabela vazia.");
  const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n");
  download(`project15-${table}-${new Date().toISOString().slice(0, 10)}.csv`, "﻿" + csv, "text/csv;charset=utf-8");
}
