import { addDays, dateRange, diffDays, today, weekday } from "../dates";
import type { Dataset } from "./dataset";
import { exerciseHistory, personalRecords } from "./training";

/** Conjunto de dias com qualquer registro feito pelo usuário. */
export function loggedDays(ds: Dataset): Set<string> {
  const s = new Set<string>();
  ds.measurements.forEach((m) => !m.is_estimate && s.add(m.measured_on));
  ds.sessions.forEach((m) => s.add(m.performed_on));
  ds.fights.forEach((m) => s.add(m.performed_on));
  ds.cardio.forEach((m) => s.add(m.performed_on));
  ds.foodLogs.forEach((m) => s.add(m.eaten_on));
  ds.water.forEach((m) => s.add(m.logged_on));
  ds.recovery.forEach((m) => s.add(m.logged_on));
  ds.checkins.forEach((m) => s.add(m.checkin_on));
  ds.photos.forEach((m) => s.add(m.taken_on));
  ds.supplementLogs.forEach((m) => s.add(m.taken_on));
  return s;
}

/** Sequência atual de dias consecutivos (conta a partir de hoje ou de ontem). */
export function currentStreak(days: Set<string>, asOf = today()): number {
  let d = days.has(asOf) ? asOf : addDays(asOf, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function longestStreak(days: Set<string>): number {
  const sorted = [...days].sort();
  let best = 0;
  let cur = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    cur = prev && diffDays(prev, d) === 1 ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = d;
  }
  return best;
}

export type Adherence = { planned: number; done: number; pct: number | null };

/** Adesão à musculação planejada (dias da rotina). Treinos extras não aumentam o score. */
export function strengthAdherence(ds: Dataset, from: string, to: string): Adherence {
  const planDays = new Set(ds.templates.filter((t) => t.active && t.weekday !== null).map((t) => t.weekday!));
  if (!planDays.size) planDays.clear();
  const start = ds.profile?.plan_start_date && ds.profile.plan_start_date > from ? ds.profile.plan_start_date : from;
  const days = dateRange(start, to);
  const planned = days.filter((d) => planDays.has(weekday(d))).length;
  // Cada semana conta no máximo o número de treinos planejados
  const sessionsInRange = ds.sessions.filter((s) => s.performed_on >= start && s.performed_on <= to).length;
  const done = Math.min(sessionsInRange, planned);
  return { planned, done, pct: planned ? (done / planned) * 100 : null };
}

export type ConsistencyLevel = { level: number; name: string; next: string | null; pct: number };

export function consistencyLevel(pct30: number): ConsistencyLevel {
  const levels = [
    { min: 0, name: "Começando" },
    { min: 30, name: "Em construção" },
    { min: 50, name: "Consistente" },
    { min: 70, name: "Sólido" },
    { min: 85, name: "Disciplina de atleta" },
  ];
  let idx = 0;
  levels.forEach((l, i) => {
    if (pct30 >= l.min) idx = i;
  });
  const next = levels[idx + 1];
  return { level: idx + 1, name: levels[idx].name, next: next ? `${next.name} a partir de ${next.min}% dos dias registrados` : null, pct: pct30 };
}

export type Medal = { id: string; title: string; description: string; earned: boolean; earnedOn?: string; progress?: string };

/**
 * Medalhas premiam consistência, registro e equilíbrio — nunca volume excessivo.
 * Não existe medalha por "mais treinos"; treinos acima do planejado não contam.
 */
export function medals(ds: Dataset, asOf = today()): Medal[] {
  const days = loggedDays(ds);
  const streakBest = longestStreak(days);
  const foodDays = new Set(ds.foodLogs.map((f) => f.eaten_on));
  const foodStreak = longestStreak(foodDays);
  const realWaist = ds.measurements.filter((m) => m.metric === "waist" && !m.is_estimate).sort((a, b) => a.measured_on.localeCompare(b.measured_on));
  const realWeights = ds.measurements.filter((m) => m.metric === "weight" && !m.is_estimate);
  const achieved = ds.goals.filter((g) => g.status === "achieved");

  let hasPR = false;
  for (const ex of ds.exercises) {
    const h = exerciseHistory(ex.id, ds.sets, ds.sessions);
    if (h.length >= 2) {
      const pr = personalRecords(h);
      if (pr.bestE1rm && pr.bestE1rm.date !== h[0].date) hasPR = true;
    }
  }

  // Semana completa: todos os treinos de musculação planejados de uma semana (seg–dom)
  let fullWeek = false;
  const plannedPerWeek = ds.templates.filter((t) => t.active && t.weekday !== null).length;
  if (plannedPerWeek) {
    const byWeek = new Map<string, number>();
    for (const s of ds.sessions) {
      const d = s.performed_on;
      const dow = (weekday(d) + 6) % 7;
      const w = addDays(d, -dow);
      byWeek.set(w, (byWeek.get(w) ?? 0) + 1);
    }
    fullWeek = [...byWeek.values()].some((n) => n >= plannedPerWeek);
  }

  // Semana equilibrada: 7 dias com ≥ 1 dia de descanso e sono médio ≥ 7h
  let balanced = false;
  for (let i = 0; i < 120 && !balanced; i++) {
    const end = addDays(asOf, -i);
    const start = addDays(end, -6);
    const trainDays = new Set([
      ...ds.sessions.filter((s) => s.performed_on >= start && s.performed_on <= end).map((s) => s.performed_on),
      ...ds.fights.filter((s) => s.performed_on >= start && s.performed_on <= end).map((s) => s.performed_on),
    ]);
    const sleeps = ds.recovery.filter((r) => r.logged_on >= start && r.logged_on <= end && r.sleep_hours !== null);
    if (trainDays.size >= 3 && trainDays.size <= 6 && sleeps.length >= 5) {
      const avg = sleeps.reduce((a, r) => a + Number(r.sleep_hours), 0) / sleeps.length;
      if (avg >= 7) balanced = true;
    }
  }

  return [
    { id: "first-log", title: "Primeiro passo", description: "Fez o primeiro registro real no app.", earned: days.size > 0 },
    { id: "streak-7", title: "7 dias seguidos", description: "Registrou algo por 7 dias consecutivos.", earned: streakBest >= 7, progress: `${Math.min(streakBest, 7)}/7` },
    { id: "streak-30", title: "30 dias seguidos", description: "Registrou algo por 30 dias consecutivos.", earned: streakBest >= 30, progress: `${Math.min(streakBest, 30)}/30` },
    { id: "food-7", title: "Diário em dia", description: "Registrou a alimentação por 7 dias seguidos.", earned: foodStreak >= 7, progress: `${Math.min(foodStreak, 7)}/7` },
    { id: "food-30", title: "Observador atento", description: "Registrou a alimentação em 30 dias diferentes (fase de observação).", earned: foodDays.size >= 30, progress: `${Math.min(foodDays.size, 30)}/30` },
    { id: "waist-first", title: "Fita métrica", description: "Registrou a primeira medição real de cintura.", earned: realWaist.length > 0, earnedOn: realWaist[0]?.measured_on },
    { id: "weigh-10", title: "Tendência, não ruído", description: "Fez 10 pesagens reais — o suficiente para médias móveis confiáveis.", earned: realWeights.length >= 10, progress: `${Math.min(realWeights.length, 10)}/10` },
    { id: "photo-first", title: "Linha do tempo", description: "Enviou a primeira foto de evolução.", earned: ds.photos.length > 0 },
    { id: "full-week", title: "Semana completa", description: "Cumpriu todos os treinos de musculação planejados em uma semana (sem exceder o plano).", earned: fullWeek },
    { id: "balanced-week", title: "Semana equilibrada", description: "Treinou de 3 a 6 dias, teve ao menos 1 dia de descanso e dormiu ≥ 7 h em média.", earned: balanced },
    { id: "first-pr", title: "Novo recorde", description: "Superou o próprio 1RM estimado em algum exercício.", earned: hasPR },
    { id: "goal-achieved", title: "Meta cumprida", description: "Concluiu uma meta.", earned: achieved.length > 0, progress: achieved.length ? `${achieved.length} meta(s)` : undefined },
  ];
}
