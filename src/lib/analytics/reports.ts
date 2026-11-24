import { addDays, dateRange, diffDays, today } from "../dates";
import type { ReportKind } from "../types";
import { latestMetric, leanMass, metricPoints } from "./body";
import { loggedDays, strengthAdherence } from "./consistency";
import type { Dataset } from "./dataset";
import { autoGoalValue, isGoalReached } from "./goals";
import { nutritionSummary, waterByDay } from "./nutrition";
import { assessRecovery } from "./recovery";
import { mean, nonNull, sum, windowMean } from "./stats";
import { exerciseHistory, loadEntries, loadSummary, strengthProgress } from "./training";

export type ReportMetrics = {
  period: { from: string; to: string; days: number };
  comparison: { from: string; to: string } | null;
  weight: { avg: number | null; n: number; prevAvg: number | null; prevN: number; change: number | null; reliable: boolean };
  waist: { first: { value: number; date: string } | null; last: { value: number; date: string } | null; change: number | null; n: number };
  bodyFat: { last: { value: number; date: string; isEstimate: boolean; method: string | null } | null; n: number };
  leanMass: { value: number; basis: string } | null;
  training: {
    strength: number;
    strengthPlanned: number;
    adherencePct: number | null;
    fights: number;
    bjj: number;
    muayThai: number;
    fightHours: number;
    avgFightIntensity: number | null;
    cardio: number;
    cardioMinutes: number;
    totalHours: number;
  };
  strength: { improving: string[]; stagnant: string[]; declining: string[]; insufficient: number };
  nutrition: ReturnType<typeof nutritionSummary>;
  water: { avgMl: number | null; daysLogged: number };
  sleep: { avg: number | null; n: number };
  recovery: { status: string; title: string; factors: { label: string; value: string; level: string }[] };
  load: { acwr: number | null; status: string; explanation: string };
  photos: number;
  consistency: { daysLogged: number; pct: number };
  goals: { title: string; status: string; current: number | null; target: number | null; unit: string | null; reached: boolean }[];
  gaps: string[];
  highlights: string[];
  attention: string[];
  recommendations: string[];
};

const KIND_DAYS: Record<Exclude<ReportKind, "custom" | "ai">, number> = { weekly: 7, "15d": 15, "30d": 30, "90d": 90 };

export function periodForKind(kind: ReportKind, asOf = today()): { from: string; to: string } {
  if (kind === "custom" || kind === "ai") return { from: addDays(asOf, -29), to: asOf };
  return { from: addDays(asOf, -(KIND_DAYS[kind] - 1)), to: asOf };
}

/**
 * Gera métricas e conclusões a partir dos dados do período. Todas as frases
 * são derivadas de dados reais; ausências são listadas em `gaps`.
 * Para o relatório de 90 dias, a comparação é com o início do projeto.
 */
export function buildReport(ds: Dataset, kind: ReportKind, from: string, to: string): ReportMetrics {
  const days = dateRange(from, to).length;
  let cmpFrom = addDays(from, -days);
  let cmpTo = addDays(from, -1);
  if (kind === "90d" && ds.profile?.plan_start_date) {
    cmpFrom = ds.profile.plan_start_date;
    cmpTo = addDays(ds.profile.plan_start_date, 13);
  }

  const wpts = metricPoints(ds.measurements, "weight");
  const w = windowMean(wpts, from, to);
  const wp = windowMean(wpts, cmpFrom, cmpTo);
  const reliable = w.n >= 3 && wp.n >= 3;

  const waistPts = metricPoints(ds.measurements, "waist").filter((p) => p.date <= to);
  const waistIn = waistPts.filter((p) => p.date >= (kind === "90d" ? cmpFrom : from));
  const waistFirst = waistIn[0] ?? null;
  const waistLast = waistIn[waistIn.length - 1] ?? null;

  const bfAll = ds.measurements.filter((m) => m.metric === "body_fat" && m.measured_on <= to);
  const bfLatest = latestMetric(bfAll, "body_fat");

  const sess = ds.sessions.filter((s) => s.performed_on >= from && s.performed_on <= to);
  const fights = ds.fights.filter((s) => s.performed_on >= from && s.performed_on <= to);
  const cardio = ds.cardio.filter((s) => s.performed_on >= from && s.performed_on <= to);
  const adherence = strengthAdherence(ds, from, to);
  const fightMinutes = sum(fights.map((f) => f.duration_min));
  const strengthMinutes = sum(sess.map((s) => s.duration_min ?? 60));
  const cardioMinutes = sum(cardio.map((c) => c.duration_min));

  const improving: string[] = [];
  const stagnant: string[] = [];
  const declining: string[] = [];
  let insufficient = 0;
  for (const ex of ds.exercises.filter((e) => !e.archived)) {
    const hist = exerciseHistory(ex.id, ds.sets, ds.sessions).filter((h) => h.date <= to);
    if (!hist.some((h) => h.date >= from)) continue;
    const p = strengthProgress(hist);
    if (p.status === "improving") improving.push(ex.name);
    else if (p.status === "stagnant") stagnant.push(ex.name);
    else if (p.status === "declining") declining.push(ex.name);
    else if (p.status === "insufficient") insufficient++;
  }

  const nutrition = nutritionSummary(ds.foodLogs, from, to, ds.profile);
  const water = waterByDay(ds.water.filter((x) => x.logged_on >= from && x.logged_on <= to));
  const sleepVals = nonNull(ds.recovery.filter((r) => r.logged_on >= from && r.logged_on <= to).map((r) => r.sleep_hours)).map(Number);
  const load = loadSummary(loadEntries(ds.sessions, ds.fights, ds.cardio), to);
  const recovery = assessRecovery(ds.recovery, ds.profile, load, ds.fights, to);
  const photos = ds.photos.filter((p) => p.taken_on >= from && p.taken_on <= to).length;
  const logged = [...loggedDays(ds)].filter((d) => d >= from && d <= to).length;
  const lean = leanMass(ds.measurements.filter((m) => m.measured_on <= to));

  const goals = ds.goals
    .filter((g) => g.status !== "cancelled")
    .map((g) => {
      const cur = autoGoalValue(g, ds, to).value;
      return { title: g.title, status: g.status, current: cur, target: g.target_value, unit: g.unit, reached: isGoalReached(g, cur) };
    });

  // ---------------- Lacunas ----------------
  const gaps: string[] = [];
  if (w.n < 3) gaps.push(`Apenas ${w.n} pesagem(ns) no período — a média de peso não é confiável (ideal: 3+ por semana, mesma condição).`);
  if (!waistPts.length) gaps.push("Circunferência abdominal nunca foi medida.");
  else if (!waistIn.length) gaps.push("Cintura não foi medida no período.");
  if (!bfLatest || bfLatest.isEstimate) gaps.push("Percentual de gordura disponível apenas como estimativa.");
  if (nutrition.daysLogged < Math.ceil(days * 0.5)) gaps.push(`Alimentação registrada em ${nutrition.daysLogged} de ${days} dias.`);
  if (sleepVals.length < Math.ceil(days * 0.5)) gaps.push(`Sono registrado em ${sleepVals.length} de ${days} dias.`);
  if (days >= 15 && !photos) gaps.push("Nenhuma foto de evolução no período.");
  if (load.estimatedShare > 0.3) gaps.push("Vários treinos sem duração ou intensidade (carga estimada).");

  // ---------------- Destaques e atenção ----------------
  const highlights: string[] = [];
  const attention: string[] = [];
  const change = reliable && w.value !== null && wp.value !== null ? w.value - wp.value : null;
  if (change !== null) {
    const ch = change.toFixed(1);
    if (Math.abs(change) < 0.3) highlights.push(`Peso médio estável (${ch} kg vs. período de comparação).`);
    else if (change < 0) highlights.push(`Peso médio ${ch} kg em relação ao período de comparação.`);
    else attention.push(`Peso médio +${ch} kg em relação ao período de comparação — avalie junto com cintura, fotos e força antes de concluir algo.`);
  }
  if (waistFirst && waistLast && waistFirst.date !== waistLast.date) {
    const d = waistLast.value - waistFirst.value;
    (d <= 0 ? highlights : attention).push(`Cintura ${d >= 0 ? "+" : ""}${d.toFixed(1)} cm (${waistFirst.date} → ${waistLast.date}).`);
  }
  if (improving.length) highlights.push(`Força evoluindo em: ${improving.slice(0, 5).join(", ")}.`);
  if (stagnant.length) attention.push(`Sem evolução recente em: ${stagnant.slice(0, 5).join(", ")}.`);
  if (declining.length) attention.push(`Queda de força em: ${declining.slice(0, 5).join(", ")}.`);
  if (adherence.pct !== null) (adherence.pct >= 75 ? highlights : attention).push(`Adesão à musculação planejada: ${adherence.done}/${adherence.planned} (${adherence.pct.toFixed(0)}%).`);
  if (fights.length) highlights.push(`${fights.length} ${fights.length === 1 ? "sessão" : "sessões"} de luta (${(fightMinutes / 60).toFixed(1)} h).`);
  const pMin = ds.profile?.protein_target_min_g;
  if (nutrition.avgProtein !== null && pMin) {
    (nutrition.avgProtein >= pMin ? highlights : attention).push(`Proteína média de ${Math.round(nutrition.avgProtein)} g/dia nos dias registrados (meta ${pMin}–${ds.profile?.protein_target_max_g ?? pMin} g).`);
  }
  const sleepAvg = mean(sleepVals);
  if (sleepAvg !== null) (sleepAvg >= 7 ? highlights : attention).push(`Sono médio de ${sleepAvg.toFixed(1)} h.`);
  if (recovery.status === "red" || recovery.status === "yellow") attention.push(`Recuperação: ${recovery.title}.`);
  if (load.status === "high" || load.status === "very_high") attention.push(load.explanation);

  // ---------------- Recomendações (conservadoras) ----------------
  const rec: string[] = [];
  if (recovery.status === "red") rec.push("Priorize recuperação: reduza volume/intensidade por alguns dias e não adicione treinos extras.");
  if (w.n < 3) rec.push("Pese-se 3–4x por semana, ao acordar, após ir ao banheiro, para formar uma média confiável.");
  if (!waistPts.length || !waistIn.length) rec.push("Meça a cintura (altura do umbigo, em jejum) ao menos a cada 15 dias.");
  if (nutrition.daysLogged < Math.ceil(days * 0.7)) rec.push("Continue a fase de observação: registre a alimentação na maior parte dos dias antes de definir metas calóricas.");
  if (nutrition.avgProtein !== null && pMin && nutrition.avgProtein < pMin) rec.push(`Aumente gradualmente a proteína em direção a ${pMin} g/dia, distribuída nas refeições.`);
  if (sleepAvg !== null && sleepAvg < 7) rec.push("Busque ao menos 7 h de sono — é o fator de recuperação mais importante com 5+ treinos de luta por semana.");
  if (stagnant.length && recovery.status !== "red") rec.push("Nos exercícios estagnados, revise faixa de repetições, técnica e descanso entre séries, ou considere uma substituição.");
  if (days >= 15 && !photos) rec.push("Tire fotos de frente, costas e perfis com a mesma luz e posição.");
  if (!rec.length) rec.push("Mantenha a rotina atual: os dados indicam consistência. Reavalie no próximo check-in.");

  return {
    period: { from, to, days },
    comparison: { from: cmpFrom, to: cmpTo },
    weight: { avg: w.value, n: w.n, prevAvg: wp.value, prevN: wp.n, change, reliable },
    waist: { first: waistFirst, last: waistLast, change: waistFirst && waistLast ? waistLast.value - waistFirst.value : null, n: waistIn.length },
    bodyFat: { last: bfLatest, n: bfAll.filter((m) => m.measured_on >= from).length },
    leanMass: lean ? { value: lean.value, basis: lean.basis } : null,
    training: {
      strength: sess.length,
      strengthPlanned: adherence.planned,
      adherencePct: adherence.pct,
      fights: fights.length,
      bjj: fights.filter((f) => f.modality === "bjj").length,
      muayThai: fights.filter((f) => f.modality === "muay_thai").length,
      fightHours: fightMinutes / 60,
      avgFightIntensity: mean(nonNull(fights.map((f) => f.intensity))),
      cardio: cardio.length,
      cardioMinutes,
      totalHours: (fightMinutes + strengthMinutes + cardioMinutes) / 60,
    },
    strength: { improving, stagnant, declining, insufficient },
    nutrition,
    water: { avgMl: mean([...water.values()]), daysLogged: water.size },
    sleep: { avg: sleepAvg, n: sleepVals.length },
    recovery: { status: recovery.status, title: recovery.title || recovery.summary, factors: recovery.factors.map(({ label, value, level }) => ({ label, value, level })) },
    load: { acwr: load.acwr, status: load.status, explanation: load.explanation },
    photos,
    consistency: { daysLogged: logged, pct: (logged / days) * 100 },
    goals,
    gaps,
    highlights,
    attention,
    recommendations: rec,
  };
}

export function reportTitle(kind: ReportKind, from: string, to: string): string {
  const names: Record<ReportKind, string> = { weekly: "Check-in semanal", "15d": "Check-in de 15 dias", "30d": "Relatório de 30 dias", "90d": "Avaliação de 90 dias", custom: "Relatório personalizado", ai: "Análise da IA" };
  return `${names[kind]} · ${from.split("-").reverse().join("/")} – ${to.split("-").reverse().join("/")}`;
}

export function reportSummaryText(m: ReportMetrics): string {
  const parts: string[] = [];
  if (m.highlights.length) parts.push("Destaques: " + m.highlights.join(" "));
  if (m.attention.length) parts.push("Atenção: " + m.attention.join(" "));
  if (m.gaps.length) parts.push("Dados ausentes: " + m.gaps.join(" "));
  return parts.join("\n\n");
}

export function daysSincePlanStart(ds: Dataset, asOf = today()): number {
  return ds.profile?.plan_start_date ? diffDays(ds.profile.plan_start_date, asOf) : 0;
}
