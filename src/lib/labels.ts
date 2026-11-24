import type { CardioActivity, EventKind, GoalStatus, MetricKey, Modality, Pose, ReportKind } from "./types";

export const METRIC_LABELS: Record<MetricKey, string> = {
  weight: "Peso",
  body_fat: "Gordura corporal",
  waist: "Cintura (abdominal)",
  arm: "Braço",
  chest: "Peito",
  hip: "Quadril",
  thigh: "Coxa",
  calf: "Panturrilha",
  height: "Altura",
  neck: "Pescoço",
  custom: "Personalizada",
};

export const MEASUREMENT_METHODS: Record<string, string[]> = {
  weight: ["Balança digital (manhã, em jejum)", "Balança da academia", "Bioimpedância", "Autodeclarado (aproximado)"],
  body_fat: ["Bioimpedância", "Adipômetro (dobras cutâneas)", "DEXA", "Fórmula da Marinha (fita)", "Estimativa visual", "Estimativa autodeclarada"],
  default: ["Fita métrica", "Avaliação profissional", "Estimativa"],
};

export const POSE_LABELS: Record<Pose, string> = {
  front: "Frente",
  back: "Costas",
  left: "Perfil esquerdo",
  right: "Perfil direito",
  free: "Livre",
};

export const MODALITY_LABELS: Record<Modality, string> = {
  bjj: "Jiu-jitsu",
  muay_thai: "Muay Thai",
};

export const BJJ_SESSION_TYPES = ["Aula técnica", "Drills", "Rola livre", "Posicional", "Preparação para competição", "Open mat", "Competição"];
export const MT_SESSION_TYPES = ["Aula técnica", "Manopla", "Saco", "Sparring", "Condicionamento", "Clinch", "Competição"];

export const CARDIO_LABELS: Record<CardioActivity, string> = {
  run: "Corrida",
  walk: "Caminhada",
  bike: "Bicicleta",
  stairs: "Escada",
  elliptical: "Elíptico",
  rope: "Corda",
  swim: "Natação",
  other: "Outro",
};

export const MEAL_LABELS: Record<string, string> = {
  breakfast: "Café da manhã",
  lunch: "Almoço",
  snack: "Lanche",
  dinner: "Jantar",
  supper: "Ceia",
};
export const MEAL_ORDER = ["breakfast", "lunch", "snack", "dinner", "supper"];
export function mealLabel(m: string): string {
  return MEAL_LABELS[m] ?? m;
}

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  active: "Em andamento",
  achieved: "Atingida",
  paused: "Pausada",
  missed: "Não atingida",
  cancelled: "Cancelada",
};

export const HORIZON_LABELS: Record<string, string> = {
  "7d": "7 dias",
  "15d": "15 dias",
  "30d": "30 dias",
  "60d": "60 dias",
  "90d": "90 dias",
  "6m": "6 meses",
  "9m": "9 meses",
  custom: "Personalizado",
};

export const HORIZON_DAYS: Record<string, number> = {
  "7d": 7,
  "15d": 15,
  "30d": 30,
  "60d": 60,
  "90d": 90,
  "6m": 182,
  "9m": 273,
};

export const GOAL_METRICS: Record<string, { label: string; unit: string; auto: boolean }> = {
  weight: { label: "Peso (média 7 dias)", unit: "kg", auto: true },
  body_fat: { label: "Gordura corporal", unit: "%", auto: true },
  waist: { label: "Cintura", unit: "cm", auto: true },
  protein_avg: { label: "Proteína média (7 dias)", unit: "g", auto: true },
  sleep_avg: { label: "Sono médio (7 dias)", unit: "h", auto: true },
  strength_sessions_week: { label: "Treinos de musculação (7 dias)", unit: "treinos", auto: true },
  fight_sessions_week: { label: "Sessões de luta (7 dias)", unit: "sessões", auto: true },
  food_logged_days: { label: "Dias com alimentação registrada (desde o início da meta)", unit: "dias", auto: true },
  waist_measured: { label: "Medições de cintura (desde o início da meta)", unit: "medições", auto: true },
  custom: { label: "Personalizado (manual)", unit: "", auto: false },
};

export const REPORT_KIND_LABELS: Record<ReportKind, string> = {
  weekly: "Semanal",
  "15d": "15 dias",
  "30d": "30 dias",
  "90d": "90 dias",
  custom: "Personalizado",
  ai: "Análise IA",
};

export const EVENT_KIND_LABELS: Record<EventKind, string> = {
  strength: "Musculação",
  bjj: "Jiu-jitsu",
  muay_thai: "Muay Thai",
  cardio: "Cardio",
  checkin: "Check-in",
  competition: "Competição",
  assessment: "Avaliação física",
  rest: "Descanso",
  other: "Outro",
};

export const EVENT_KIND_COLORS: Record<EventKind, string> = {
  strength: "bg-emerald-400",
  bjj: "bg-sky-400",
  muay_thai: "bg-orange-400",
  cardio: "bg-violet-400",
  checkin: "bg-zinc-300",
  competition: "bg-rose-400",
  assessment: "bg-amber-300",
  rest: "bg-zinc-600",
  other: "bg-zinc-500",
};

export const TABLE_LABELS: Record<string, string> = {
  profiles: "Perfil",
  body_measurements: "Medidas corporais",
  progress_photos: "Fotos",
  exercises: "Exercícios",
  workout_templates: "Rotinas de treino",
  template_exercises: "Exercícios da rotina",
  workout_sessions: "Treinos de musculação",
  workout_sets: "Séries",
  fight_sessions: "Sessões de luta",
  competitions: "Competições",
  food_items: "Banco de alimentos",
  food_logs: "Diário alimentar",
  meal_templates: "Refeições favoritas",
  water_logs: "Água",
  supplements: "Suplementos",
  supplement_logs: "Registro de suplementos",
  recovery_logs: "Recuperação e sono",
  cardio_sessions: "Cardio",
  daily_checkins: "Check-ins diários",
  goals: "Metas",
  goal_updates: "Atualizações de metas",
  reports: "Relatórios",
  calendar_events: "Calendário",
};

export const SUPPLEMENT_PRESETS = ["Creatina", "Vitamina D", "Magnésio", "Zinco", "Ômega 3", "Whey protein", "Cafeína"];
