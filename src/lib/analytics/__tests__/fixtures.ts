import { emptyDataset, type Dataset } from "../dataset";
import type { BodyMeasurement, FightSession, Profile, RecoveryLog, WorkoutSession, WorkoutSet } from "../../types";

let seq = 0;
const base = () => ({ id: `id-${++seq}`, user_id: "u", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });

export const profile: Profile = {
  id: "u", display_name: "Teste", project_name: "PROJECT 15", birth_date: null, sex: null, height_cm: 165,
  reference_weight_kg: 65, reference_weight_is_estimate: true, estimated_body_fat_pct: 20, target_body_fat_pct: 15,
  target_weight_kg: null, sports: ["bjj", "muay_thai"], fight_sessions_per_week: 5, strength_days: [2, 4, 5, 6],
  protein_target_min_g: 120, protein_target_max_g: 140, calorie_target_kcal: null, maintenance_kcal_known: null,
  water_target_ml: null, sleep_target_hours: 7.5, waist_cm_baseline: null, nutrition_phase: "observation",
  plan_start_date: "2026-01-01", plan_months: 9, weight_unit: "kg", length_unit: "cm",
  notification_prefs: { daily_checkin: true, daily_checkin_time: "21:00", weekly_checkin: true, water: false, supplements: false },
  onboarding_reviewed: true, created_at: "", updated_at: "",
};

export function measurement(metric: BodyMeasurement["metric"], measured_on: string, value: number, is_estimate = false): BodyMeasurement {
  return { ...base(), metric, measured_on, value, unit: metric === "weight" ? "kg" : metric === "body_fat" ? "%" : "cm", method: null, is_estimate, notes: null, custom_name: null };
}

export function session(performed_on: string, extra: Partial<WorkoutSession> = {}): WorkoutSession {
  return { ...base(), performed_on, template_id: null, name: "Upper A", duration_min: 60, session_rpe: 7, notes: null, ...extra };
}

export function set(session_id: string, exercise_id: string, weight_kg: number, reps: number, extra: Partial<WorkoutSet> = {}): WorkoutSet {
  return { ...base(), session_id, exercise_id, set_number: 1, weight_kg, reps, rpe: null, rir: null, rest_seconds: null, is_warmup: false, notes: null, ...extra };
}

export function fight(performed_on: string, extra: Partial<FightSession> = {}): FightSession {
  return { ...base(), performed_on, modality: "bjj", duration_min: 90, session_type: null, techniques: null, rolls: null, pad_rounds: null, bag_rounds: null, sparring_rounds: null, conditioning_min: null, intensity: 7, difficulty: null, performance: 7, notes: null, ...extra };
}

export function recovery(logged_on: string, extra: Partial<RecoveryLog> = {}): RecoveryLog {
  return { ...base(), logged_on, sleep_hours: 8, sleep_quality: 4, wake_energy: 4, muscle_fatigue: 2, soreness: 2, stress: 2, motivation: 4, resting_hr: null, notes: null, ...extra };
}

export function dataset(extra: Partial<Dataset> = {}): Dataset {
  return { ...emptyDataset(), profile, ...extra };
}
