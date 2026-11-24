import { addDays, diffDays, startOfWeek, today } from "../dates";
import type { CardioSession, Exercise, FightSession, TemplateExercise, WorkoutSession, WorkoutSet } from "../types";
import { mean, sum } from "./stats";

/** 1RM estimado (Epley). Só faz sentido para 1–15 repetições. */
export function e1rm(weight: number | null, reps: number | null): number | null {
  if (!weight || !reps || reps <= 0 || reps > 15) return null;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export type ExerciseSession = {
  sessionId: string;
  date: string;
  sets: WorkoutSet[];
  workingSets: WorkoutSet[];
  topWeight: number | null;
  bestE1rm: number | null;
  volume: number; // kg × reps (séries válidas)
  totalReps: number;
};

export function exerciseHistory(exerciseId: string, sets: WorkoutSet[], sessions: WorkoutSession[]): ExerciseSession[] {
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const bySession = new Map<string, WorkoutSet[]>();
  for (const st of sets) {
    if (st.exercise_id !== exerciseId) continue;
    const arr = bySession.get(st.session_id) ?? [];
    arr.push(st);
    bySession.set(st.session_id, arr);
  }
  const out: ExerciseSession[] = [];
  for (const [sid, ss] of bySession) {
    const sess = sessionById.get(sid);
    if (!sess) continue;
    const working = ss.filter((s) => !s.is_warmup).sort((a, b) => a.set_number - b.set_number);
    const weights = working.map((s) => Number(s.weight_kg ?? 0)).filter((w) => w > 0);
    const e1rms = working.map((s) => e1rm(Number(s.weight_kg ?? 0), s.reps)).filter((x): x is number => x !== null);
    out.push({
      sessionId: sid,
      date: sess.performed_on,
      sets: ss,
      workingSets: working,
      topWeight: weights.length ? Math.max(...weights) : null,
      bestE1rm: e1rms.length ? Math.max(...e1rms) : null,
      volume: sum(working.map((s) => Number(s.weight_kg ?? 0) * (s.reps ?? 0))),
      totalReps: sum(working.map((s) => s.reps ?? 0)),
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

export type PersonalRecords = {
  maxWeight: { value: number; reps: number | null; date: string } | null;
  bestE1rm: { value: number; date: string } | null;
  maxVolume: { value: number; date: string } | null;
  maxReps: { value: number; weight: number | null; date: string } | null;
};

export function personalRecords(hist: ExerciseSession[]): PersonalRecords {
  let maxWeight: PersonalRecords["maxWeight"] = null;
  let best: PersonalRecords["bestE1rm"] = null;
  let maxVol: PersonalRecords["maxVolume"] = null;
  let maxReps: PersonalRecords["maxReps"] = null;
  for (const h of hist) {
    for (const s of h.workingSets) {
      const w = Number(s.weight_kg ?? 0);
      if (w > 0 && (!maxWeight || w > maxWeight.value)) maxWeight = { value: w, reps: s.reps, date: h.date };
      if (s.reps && (!maxReps || s.reps > maxReps.value)) maxReps = { value: s.reps, weight: s.weight_kg, date: h.date };
    }
    if (h.bestE1rm && (!best || h.bestE1rm > best.value)) best = { value: h.bestE1rm, date: h.date };
    if (h.volume > 0 && (!maxVol || h.volume > maxVol.value)) maxVol = { value: h.volume, date: h.date };
  }
  return { maxWeight, bestE1rm: best, maxVolume: maxVol, maxReps };
}

export type ProgressStatus = {
  status: "insufficient" | "improving" | "stable" | "stagnant" | "declining";
  label: string;
  detail: string;
  changePct: number | null;
};

/**
 * Evolução de força com base no 1RM estimado.
 * - Compara a média das 2 últimas sessões com a média das 3 anteriores.
 * - "Estagnado": sem novo melhor 1RM nas últimas 4+ sessões cobrindo ≥ 21 dias.
 */
export function strengthProgress(hist: ExerciseSession[]): ProgressStatus {
  const valid = hist.filter((h) => h.bestE1rm !== null);
  if (valid.length < 3) {
    return { status: "insufficient", label: "Poucos dados", detail: `${valid.length} sessão(ões) com carga e repetições registradas — são necessárias ao menos 3.`, changePct: null };
  }
  const recent = valid.slice(-2).map((h) => h.bestE1rm!);
  const prior = valid.slice(-5, -2).map((h) => h.bestE1rm!);
  const r = mean(recent)!;
  const p = mean(prior)!;
  const changePct = ((r - p) / p) * 100;

  // estagnação: melhor marca não superada nas últimas N sessões
  const lastN = valid.slice(-4);
  const before = valid.slice(0, -4);
  if (before.length && lastN.length === 4 && diffDays(lastN[0].date, lastN[3].date) >= 21) {
    const bestBefore = Math.max(...before.map((h) => h.bestE1rm!));
    const bestRecent = Math.max(...lastN.map((h) => h.bestE1rm!));
    if (bestRecent <= bestBefore * 1.005) {
      return {
        status: "stagnant",
        label: "Estagnado",
        detail: `Sem novo recorde de 1RM estimado nas últimas 4 sessões (${diffDays(lastN[0].date, lastN[3].date)} dias). Considere ajustar faixa de repetições, técnica, descanso ou substituir o exercício.`,
        changePct,
      };
    }
  }
  if (changePct >= 2) return { status: "improving", label: "Evoluindo", detail: `1RM estimado ${changePct.toFixed(1)}% acima das sessões anteriores.`, changePct };
  if (changePct <= -5) return { status: "declining", label: "Em queda", detail: `1RM estimado ${Math.abs(changePct).toFixed(1)}% abaixo das sessões anteriores. Verifique sono, fadiga e carga de lutas.`, changePct };
  return { status: "stable", label: "Estável", detail: `Variação de ${changePct.toFixed(1)}% no 1RM estimado.`, changePct };
}

export type ProgressionSuggestion = {
  kind: "increase_load" | "increase_reps" | "maintain" | "reduce" | "none";
  text: string;
  suggestedWeight: number | null;
};

/** Arredonda para incrementos práticos de academia. */
export function roundToIncrement(kg: number, inc = 1): number {
  return Math.round(kg / inc) * inc;
}

/**
 * Dupla progressão conservadora. Nunca aplicada automaticamente — é só uma sugestão
 * que o usuário confirma. Se a recuperação estiver ruim, recomenda manter.
 */
export function suggestProgression(
  last: ExerciseSession | undefined,
  plan: Pick<TemplateExercise, "sets" | "rep_min" | "rep_max"> | undefined,
  recovery: "green" | "yellow" | "red" | "insufficient",
): ProgressionSuggestion {
  if (!last || !last.workingSets.length) return { kind: "none", text: "Registre a primeira sessão deste exercício para receber sugestões.", suggestedWeight: null };
  const top = last.topWeight;
  const repMin = plan?.rep_min ?? null;
  const repMax = plan?.rep_max ?? null;
  if (!top || !repMax) {
    return { kind: "none", text: "Defina a faixa de repetições na rotina e registre carga para receber sugestões.", suggestedWeight: null };
  }
  const atTop = last.workingSets.filter((s) => Number(s.weight_kg ?? 0) >= top);
  const allHitMax = atTop.length > 0 && atTop.every((s) => (s.reps ?? 0) >= repMax);
  const anyBelowMin = repMin !== null && atTop.some((s) => (s.reps ?? 0) < repMin);
  const veryHard = atTop.some((s) => (s.rpe !== null && Number(s.rpe) >= 10) || s.rir === 0);

  if (recovery === "red") {
    return { kind: "maintain", text: "Recuperação em vermelho: mantenha a carga atual (ou reduza o volume) até os sinais melhorarem.", suggestedWeight: top };
  }
  if (anyBelowMin) {
    return {
      kind: veryHard ? "reduce" : "maintain",
      text: veryHard
        ? `Repetições abaixo de ${repMin} com esforço máximo. Considere reduzir ~5% (≈ ${roundToIncrement(top * 0.95)} kg) e reconstruir.`
        : `Mantenha ${top} kg e busque chegar a ${repMin}–${repMax} repetições em todas as séries.`,
      suggestedWeight: veryHard ? roundToIncrement(top * 0.95) : top,
    };
  }
  if (allHitMax && !veryHard) {
    const inc = top < 20 ? 1 : top < 60 ? 2 : 2.5;
    const next = roundToIncrement(top + Math.max(inc, top * 0.025), top < 20 ? 0.5 : 1);
    return {
      kind: recovery === "yellow" ? "maintain" : "increase_load",
      text:
        recovery === "yellow"
          ? `Você atingiu ${repMax} repetições com ${top} kg, mas a recuperação está em atenção. Considere manter mais uma sessão antes de subir para ~${next} kg.`
          : `Todas as séries atingiram ${repMax} repetições com ${top} kg. Sugestão: subir para ~${next} kg e voltar para ${repMin ?? repMax - 2} repetições. Confirme antes de aplicar.`,
      suggestedWeight: next,
    };
  }
  return { kind: "increase_reps", text: `Mantenha ${top} kg e tente adicionar 1 repetição por série até chegar a ${repMax}.`, suggestedWeight: top };
}

// ---------------------------------------------------------------------------
// Carga de treino total (método session-RPE: duração × intensidade)
// ---------------------------------------------------------------------------

export type LoadEntry = { date: string; source: "strength" | "fight" | "cardio"; minutes: number; intensity: number; load: number; estimated: boolean };

export const DEFAULT_STRENGTH_MINUTES = 60;
export const DEFAULT_INTENSITY = 6;

export function loadEntries(sessions: WorkoutSession[], fights: FightSession[], cardio: CardioSession[]): LoadEntry[] {
  const out: LoadEntry[] = [];
  for (const s of sessions) {
    const minutes = s.duration_min ?? DEFAULT_STRENGTH_MINUTES;
    const intensity = s.session_rpe ? Number(s.session_rpe) : DEFAULT_INTENSITY;
    out.push({ date: s.performed_on, source: "strength", minutes, intensity, load: minutes * intensity, estimated: !s.duration_min || !s.session_rpe });
  }
  for (const f of fights) {
    const intensity = f.intensity ?? DEFAULT_INTENSITY;
    out.push({ date: f.performed_on, source: "fight", minutes: f.duration_min, intensity, load: f.duration_min * intensity, estimated: !f.intensity });
  }
  for (const c of cardio) {
    const intensity = c.intensity ?? 4;
    out.push({ date: c.performed_on, source: "cardio", minutes: c.duration_min, intensity, load: c.duration_min * intensity, estimated: !c.intensity });
  }
  return out;
}

export type LoadSummary = {
  acute7: number;
  chronicWeeklyAvg: number | null; // média semanal dos últimos 28 dias
  acwr: number | null;
  sessions7: number;
  hours7: number;
  restDays7: number;
  estimatedShare: number;
  historyDays: number;
  status: "insufficient" | "low" | "ok" | "high" | "very_high";
  explanation: string;
};

export function loadSummary(entries: LoadEntry[], asOf = today()): LoadSummary {
  const d7 = addDays(asOf, -6);
  const d28 = addDays(asOf, -27);
  const last7 = entries.filter((e) => e.date >= d7 && e.date <= asOf);
  const last28 = entries.filter((e) => e.date >= d28 && e.date <= asOf);
  const acute7 = sum(last7.map((e) => e.load));
  const first = entries.map((e) => e.date).sort()[0];
  const historyDays = first ? diffDays(first, asOf) + 1 : 0;
  const chronicWeeklyAvg = historyDays >= 21 ? sum(last28.map((e) => e.load)) / (Math.min(historyDays, 28) / 7) : null;
  const acwr = chronicWeeklyAvg && chronicWeeklyAvg > 0 ? acute7 / chronicWeeklyAvg : null;
  const activeDays = new Set(last7.map((e) => e.date));
  const restDays7 = 7 - activeDays.size;
  const estimatedShare = last7.length ? last7.filter((e) => e.estimated).length / last7.length : 0;

  let status: LoadSummary["status"] = "insufficient";
  let explanation = "São necessários ao menos 21 dias de histórico de treinos para comparar a carga recente com a habitual.";
  if (acwr !== null) {
    if (acwr > 1.8) {
      status = "very_high";
      explanation = `A carga dos últimos 7 dias está ${(acwr * 100 - 100).toFixed(0)}% acima da sua média recente. Aumentos bruscos elevam o risco de sobrecarga.`;
    } else if (acwr > 1.4) {
      status = "high";
      explanation = `Carga dos últimos 7 dias ${(acwr * 100 - 100).toFixed(0)}% acima da média das últimas 4 semanas. Atenção à recuperação.`;
    } else if (acwr < 0.6) {
      status = "low";
      explanation = "Carga recente bem abaixo da habitual (semana leve, descanso ou poucos registros).";
    } else {
      status = "ok";
      explanation = "Carga recente compatível com a sua média das últimas semanas.";
    }
  }
  if (restDays7 === 0 && last7.length > 0) explanation += " Nenhum dia sem treino nos últimos 7 dias.";
  if (estimatedShare > 0.3) explanation += " Parte da carga foi estimada porque faltam duração ou intensidade em alguns treinos.";
  return {
    acute7,
    chronicWeeklyAvg,
    acwr,
    sessions7: last7.length,
    hours7: sum(last7.map((e) => e.minutes)) / 60,
    restDays7,
    estimatedShare,
    historyDays,
    status,
    explanation,
  };
}

/** Séries semanais por grupo muscular (somente séries válidas). */
export function weeklySetsByMuscle(sets: WorkoutSet[], sessions: WorkoutSession[], exercises: Exercise[], asOf = today()): { group: string; sets: number }[] {
  const from = addDays(asOf, -6);
  const sessIds = new Set(sessions.filter((s) => s.performed_on >= from && s.performed_on <= asOf).map((s) => s.id));
  const exById = new Map(exercises.map((e) => [e.id, e]));
  const map = new Map<string, number>();
  for (const s of sets) {
    if (!sessIds.has(s.session_id) || s.is_warmup) continue;
    const g = exById.get(s.exercise_id)?.muscle_group || "Outros";
    map.set(g, (map.get(g) ?? 0) + 1);
  }
  return [...map.entries()].map(([group, n]) => ({ group, sets: n })).sort((a, b) => b.sets - a.sets);
}

export type WeekBucket = { week: string; strength: number; bjj: number; muay_thai: number; cardio: number; fightMinutes: number };

export function weeklyFrequency(sessions: WorkoutSession[], fights: FightSession[], cardio: CardioSession[], from: string, to: string): WeekBucket[] {
  const map = new Map<string, WeekBucket>();
  const get = (d: string) => {
    const w = startOfWeek(d);
    if (!map.has(w)) map.set(w, { week: w, strength: 0, bjj: 0, muay_thai: 0, cardio: 0, fightMinutes: 0 });
    return map.get(w)!;
  };
  let w = startOfWeek(from);
  while (w <= to) {
    get(w);
    w = addDays(w, 7);
  }
  for (const s of sessions) if (s.performed_on >= from && s.performed_on <= to) get(s.performed_on).strength++;
  for (const f of fights)
    if (f.performed_on >= from && f.performed_on <= to) {
      const b = get(f.performed_on);
      b[f.modality]++;
      b.fightMinutes += f.duration_min;
    }
  for (const c of cardio) if (c.performed_on >= from && c.performed_on <= to) get(c.performed_on).cardio++;
  return [...map.values()].sort((a, b) => a.week.localeCompare(b.week));
}

export type CardioAdvice = { recommend: boolean; text: string };

/** Sugere cardio adicional apenas quando faz sentido diante da carga total. */
export function cardioAdvice(load: LoadSummary, fights7: number, recoveryStatus: string, goalFatLoss: boolean): CardioAdvice {
  if (recoveryStatus === "red") return { recommend: false, text: "Recuperação em vermelho: não adicione cardio. Priorize sono e descanso." };
  if (load.status === "high" || load.status === "very_high") return { recommend: false, text: "Sua carga de treino já está elevada. Cardio extra não é recomendado agora." };
  if (fights7 >= 4) return { recommend: false, text: `Você fez ${fights7} sessões de luta nos últimos 7 dias — isso já representa um volume aeróbico/anaeróbico importante. Cardio adicional não é necessário.` };
  if (load.sessions7 === 0) return { recommend: false, text: "Sem treinos registrados nos últimos 7 dias. Retome a rotina principal antes de pensar em cardio extra." };
  if (goalFatLoss && recoveryStatus !== "yellow" && fights7 <= 2) {
    return { recommend: true, text: `Apenas ${fights7} sessão(ões) de luta na semana. Se quiser, 1–2 sessões leves (ex.: caminhada de 30–40 min, intensidade 3–4/10) podem complementar sem prejudicar a recuperação.` };
  }
  return { recommend: false, text: "A carga atual parece adequada. Não há necessidade clara de cardio adicional." };
}
