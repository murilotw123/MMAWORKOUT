// Tipos das tabelas do banco (espelham supabase/migrations).
// Valores numéricos do Postgres (numeric) chegam como number via PostgREST.

type Base = {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
};

export type WeightUnit = "kg" | "lb";
export type LengthUnit = "cm" | "in";

export type NotificationPrefs = {
  daily_checkin: boolean;
  daily_checkin_time: string;
  weekly_checkin: boolean;
  water: boolean;
  supplements: boolean;
};

export type Profile = {
  id: string;
  display_name: string | null;
  project_name: string;
  birth_date: string | null;
  sex: "male" | "female" | "other" | null;
  height_cm: number | null;
  reference_weight_kg: number | null;
  reference_weight_is_estimate: boolean;
  estimated_body_fat_pct: number | null;
  target_body_fat_pct: number | null;
  target_weight_kg: number | null;
  sports: string[];
  fight_sessions_per_week: number | null;
  strength_days: number[];
  protein_target_min_g: number | null;
  protein_target_max_g: number | null;
  calorie_target_kcal: number | null;
  maintenance_kcal_known: number | null;
  water_target_ml: number | null;
  sleep_target_hours: number | null;
  waist_cm_baseline: number | null;
  nutrition_phase: "observation" | "maintenance" | "deficit" | "surplus" | "recomp";
  plan_start_date: string;
  plan_months: number;
  weight_unit: WeightUnit;
  length_unit: LengthUnit;
  notification_prefs: NotificationPrefs;
  onboarding_reviewed: boolean;
  created_at: string;
  updated_at: string;
};

export type MetricKey =
  | "weight"
  | "body_fat"
  | "waist"
  | "arm"
  | "chest"
  | "hip"
  | "thigh"
  | "calf"
  | "height"
  | "neck"
  | "custom";

export type BodyMeasurement = Base & {
  measured_on: string;
  metric: MetricKey;
  custom_name: string | null;
  value: number;
  unit: string;
  method: string | null;
  is_estimate: boolean;
  notes: string | null;
};

export type Pose = "front" | "back" | "left" | "right" | "free";

export type ProgressPhoto = Base & {
  taken_on: string;
  pose: Pose;
  storage_path: string;
  width: number | null;
  height: number | null;
  notes: string | null;
};

export type Exercise = Base & {
  name: string;
  muscle_group: string | null;
  equipment: string | null;
  notes: string | null;
  archived: boolean;
};

export type WorkoutTemplate = Base & {
  name: string;
  weekday: number | null;
  position: number;
  notes: string | null;
  active: boolean;
};

export type TemplateExercise = Base & {
  template_id: string;
  exercise_id: string;
  position: number;
  sets: number;
  rep_min: number | null;
  rep_max: number | null;
  rest_seconds: number | null;
  notes: string | null;
};

export type WorkoutSession = Base & {
  performed_on: string;
  template_id: string | null;
  name: string;
  duration_min: number | null;
  session_rpe: number | null;
  notes: string | null;
};

export type WorkoutSet = Base & {
  session_id: string;
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight_kg: number | null;
  rpe: number | null;
  rir: number | null;
  rest_seconds: number | null;
  is_warmup: boolean;
  notes: string | null;
};

export type Modality = "bjj" | "muay_thai";

export type FightSession = Base & {
  performed_on: string;
  modality: Modality;
  duration_min: number;
  session_type: string | null;
  techniques: string | null;
  rolls: number | null;
  pad_rounds: number | null;
  bag_rounds: number | null;
  sparring_rounds: number | null;
  conditioning_min: number | null;
  intensity: number | null;
  difficulty: number | null;
  performance: number | null;
  notes: string | null;
};

export type Competition = Base & {
  event_date: string;
  name: string;
  modality: "bjj" | "muay_thai" | "other" | null;
  category: string | null;
  weight_class: string | null;
  location: string | null;
  objectives: string | null;
  result: string | null;
  notes: string | null;
};

export type FoodItem = Base & {
  name: string;
  brand: string | null;
  serving_size: number;
  serving_unit: string;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  source: "manual" | "open_food_facts" | "label";
  external_id: string | null;
  is_favorite: boolean;
};

export type FoodLog = Base & {
  eaten_on: string;
  meal: string;
  food_item_id: string | null;
  name: string;
  quantity: number;
  unit: string;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  is_estimate: boolean;
  notes: string | null;
};

export type MealTemplateItem = {
  name: string;
  quantity: number;
  unit: string;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  is_estimate: boolean;
  food_item_id: string | null;
};

export type MealTemplate = Base & {
  name: string;
  meal: string | null;
  items: MealTemplateItem[];
};

export type WaterLog = Base & {
  logged_on: string;
  amount_ml: number;
  logged_at: string;
  notes: string | null;
};

export type Supplement = Base & {
  name: string;
  dose: string | null;
  time_of_day: string | null;
  frequency: string | null;
  start_date: string | null;
  end_date: string | null;
  active: boolean;
  notes: string | null;
};

export type SupplementLog = Base & {
  supplement_id: string;
  taken_on: string;
  taken: boolean;
  notes: string | null;
};

export type RecoveryLog = Base & {
  logged_on: string;
  sleep_hours: number | null;
  sleep_quality: number | null;
  wake_energy: number | null;
  muscle_fatigue: number | null;
  soreness: number | null;
  stress: number | null;
  motivation: number | null;
  resting_hr: number | null;
  notes: string | null;
};

export type CardioActivity = "run" | "walk" | "bike" | "stairs" | "elliptical" | "rope" | "swim" | "other";

export type CardioSession = Base & {
  performed_on: string;
  activity: CardioActivity;
  duration_min: number;
  distance_km: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  intensity: number | null;
  calories_est: number | null;
  notes: string | null;
};

export type DailyCheckin = Base & {
  checkin_on: string;
  energy: number | null;
  mood: number | null;
  nutrition_quality: number | null;
  notes: string | null;
};

export type GoalStatus = "active" | "achieved" | "paused" | "missed" | "cancelled";

export type Goal = Base & {
  title: string;
  description: string | null;
  category: "primary" | "secondary";
  horizon: "7d" | "15d" | "30d" | "60d" | "90d" | "6m" | "9m" | "custom";
  metric: string;
  unit: string | null;
  direction: "increase" | "decrease" | "maintain";
  start_value: number | null;
  target_value: number | null;
  current_value: number | null;
  start_date: string;
  due_date: string;
  status: GoalStatus;
  completed_at: string | null;
};

export type GoalUpdate = Base & {
  goal_id: string;
  recorded_on: string;
  value: number | null;
  notes: string | null;
};

export type ReportKind = "weekly" | "15d" | "30d" | "90d" | "custom" | "ai";

export type Report = Base & {
  kind: ReportKind;
  period_start: string;
  period_end: string;
  title: string;
  metrics: Record<string, unknown>;
  summary: string | null;
  source: "auto" | "ai";
};

export type EventKind =
  | "strength"
  | "bjj"
  | "muay_thai"
  | "cardio"
  | "checkin"
  | "competition"
  | "assessment"
  | "rest"
  | "other";

export type CalendarEvent = Base & {
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  kind: EventKind;
  title: string;
  notes: string | null;
  completed: boolean;
};

export type AiMessage = Base & {
  role: "user" | "assistant";
  content: string;
};

export type AuditEntry = {
  id: number;
  user_id: string;
  table_name: string;
  record_id: string | null;
  action: "insert" | "update" | "delete";
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
};

export type TableMap = {
  profiles: Profile;
  body_measurements: BodyMeasurement;
  progress_photos: ProgressPhoto;
  exercises: Exercise;
  workout_templates: WorkoutTemplate;
  template_exercises: TemplateExercise;
  workout_sessions: WorkoutSession;
  workout_sets: WorkoutSet;
  fight_sessions: FightSession;
  competitions: Competition;
  food_items: FoodItem;
  food_logs: FoodLog;
  meal_templates: MealTemplate;
  water_logs: WaterLog;
  supplements: Supplement;
  supplement_logs: SupplementLog;
  recovery_logs: RecoveryLog;
  cardio_sessions: CardioSession;
  daily_checkins: DailyCheckin;
  goals: Goal;
  goal_updates: GoalUpdate;
  reports: Report;
  calendar_events: CalendarEvent;
  ai_messages: AiMessage;
  audit_log: AuditEntry;
};

export type TableName = keyof TableMap;
export type Row<T extends TableName> = TableMap[T];

/** Campos gerados pelo banco — nunca enviados em insert. */
export type Insert<T extends TableName> = Omit<Row<T>, "id" | "user_id" | "created_at" | "updated_at"> & {
  id?: string;
};

/** Coluna de data principal de cada tabela (usada para filtros por período). */
export const DATE_COLUMN: Partial<Record<TableName, string>> = {
  body_measurements: "measured_on",
  progress_photos: "taken_on",
  workout_sessions: "performed_on",
  fight_sessions: "performed_on",
  competitions: "event_date",
  food_logs: "eaten_on",
  water_logs: "logged_on",
  supplement_logs: "taken_on",
  recovery_logs: "logged_on",
  cardio_sessions: "performed_on",
  daily_checkins: "checkin_on",
  goal_updates: "recorded_on",
  reports: "period_end",
  calendar_events: "event_date",
};
