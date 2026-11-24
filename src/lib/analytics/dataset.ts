import type {
  BodyMeasurement,
  CalendarEvent,
  CardioSession,
  Competition,
  DailyCheckin,
  Exercise,
  FightSession,
  FoodLog,
  Goal,
  GoalUpdate,
  Profile,
  ProgressPhoto,
  RecoveryLog,
  Report,
  Supplement,
  SupplementLog,
  TemplateExercise,
  WaterLog,
  WorkoutSession,
  WorkoutSet,
  WorkoutTemplate,
} from "../types";

/** Todos os dados do usuário necessários para análises. */
export type Dataset = {
  profile: Profile | null;
  measurements: BodyMeasurement[];
  photos: ProgressPhoto[];
  exercises: Exercise[];
  templates: WorkoutTemplate[];
  templateExercises: TemplateExercise[];
  sessions: WorkoutSession[];
  sets: WorkoutSet[];
  fights: FightSession[];
  competitions: Competition[];
  cardio: CardioSession[];
  foodLogs: FoodLog[];
  water: WaterLog[];
  supplements: Supplement[];
  supplementLogs: SupplementLog[];
  recovery: RecoveryLog[];
  checkins: DailyCheckin[];
  goals: Goal[];
  goalUpdates: GoalUpdate[];
  events: CalendarEvent[];
  reports: Report[];
};

export const DATASET_TABLES = {
  measurements: "body_measurements",
  photos: "progress_photos",
  exercises: "exercises",
  templates: "workout_templates",
  templateExercises: "template_exercises",
  sessions: "workout_sessions",
  sets: "workout_sets",
  fights: "fight_sessions",
  competitions: "competitions",
  cardio: "cardio_sessions",
  foodLogs: "food_logs",
  water: "water_logs",
  supplements: "supplements",
  supplementLogs: "supplement_logs",
  recovery: "recovery_logs",
  checkins: "daily_checkins",
  goals: "goals",
  goalUpdates: "goal_updates",
  events: "calendar_events",
  reports: "reports",
} as const;

export function emptyDataset(): Dataset {
  return {
    profile: null,
    measurements: [],
    photos: [],
    exercises: [],
    templates: [],
    templateExercises: [],
    sessions: [],
    sets: [],
    fights: [],
    competitions: [],
    cardio: [],
    foodLogs: [],
    water: [],
    supplements: [],
    supplementLogs: [],
    recovery: [],
    checkins: [],
    goals: [],
    goalUpdates: [],
    events: [],
    reports: [],
  };
}

export function inRange(date: string, from: string, to: string): boolean {
  return date >= from && date <= to;
}
