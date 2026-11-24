import { bodyFatProgress, latestMetric, leanMass, metricPoints, weightSummary } from "../analytics/body";
import { consistencyLevel, currentStreak, loggedDays } from "../analytics/consistency";
import type { Dataset } from "../analytics/dataset";
import { autoGoalValue } from "../analytics/goals";
import { estimateMaintenance } from "../analytics/nutrition";
import { assessRecovery } from "../analytics/recovery";
import { buildReport } from "../analytics/reports";
import { dailyMean } from "../analytics/stats";
import { exerciseHistory, loadEntries, loadSummary, personalRecords, strengthProgress } from "../analytics/training";
import { addDays, dateRange, diffDays, today } from "../dates";

const r1 = (v: number | null | undefined) => (v === null || v === undefined ? null : Math.round(v * 10) / 10);

/**
 * Resumo compacto e estruturado dos dados do usuário para a IA.
 * Contém apenas dados registrados e métricas derivadas (com indicação de estimativa).
 * Não inclui nome, e-mail ou fotos.
 */
export function buildAiContext(ds: Dataset, asOf = today()) {
  const p = ds.profile;
  const ws = weightSummary(ds.measurements, asOf);
  const load = loadSummary(loadEntries(ds.sessions, ds.fights, ds.cardio), asOf);
  const days = loggedDays(ds);
  const last30 = dateRange(addDays(asOf, -29), asOf).filter((d) => days.has(d)).length;

  const weightsDaily = dailyMean(metricPoints(ds.measurements, "weight")).filter((x) => x.date >= addDays(asOf, -120));
  const allMeasurements = ds.measurements
    .filter((m) => m.metric !== "weight")
    .sort((a, b) => a.measured_on.localeCompare(b.measured_on))
    .map((m) => ({ date: m.measured_on, metric: m.metric === "custom" ? m.custom_name : m.metric, value: r1(Number(m.value)), unit: m.unit, estimate: m.is_estimate, method: m.method }));

  const strength = ds.exercises
    .filter((e) => !e.archived)
    .map((e) => {
      const h = exerciseHistory(e.id, ds.sets, ds.sessions);
      if (!h.length) return null;
      const pr = personalRecords(h);
      const prog = strengthProgress(h);
      return {
        exercise: e.name,
        group: e.muscle_group,
        sessions: h.length,
        status: prog.status,
        changePct: r1(prog.changePct),
        bestE1rmKg: r1(pr.bestE1rm?.value),
        last5: h.slice(-5).map((x) => ({ date: x.date, topKg: r1(x.topWeight), e1rmKg: r1(x.bestE1rm), sets: x.workingSets.map((s) => `${s.weight_kg ?? "?"}x${s.reps ?? "?"}${s.rpe ? "@" + s.rpe : ""}`).join(" ") })),
      };
    })
    .filter(Boolean);

  return {
    hoje: asOf,
    perfil: p && {
      altura_cm: p.height_cm,
      peso_referencia_kg: p.reference_weight_kg,
      peso_referencia_e_estimativa: p.reference_weight_is_estimate,
      gordura_estimada_inicial_pct: p.estimated_body_fat_pct,
      meta_gordura_pct: p.target_body_fat_pct,
      meta_peso_kg: p.target_weight_kg,
      modalidades: p.sports,
      lutas_planejadas_semana: p.fight_sessions_per_week,
      dias_musculacao: p.strength_days,
      meta_proteina_g: [p.protein_target_min_g, p.protein_target_max_g],
      meta_calorica_kcal: p.calorie_target_kcal,
      manutencao_informada_kcal: p.maintenance_kcal_known,
      meta_agua_ml: p.water_target_ml,
      meta_sono_h: p.sleep_target_hours,
      fase_nutricional: p.nutrition_phase,
      inicio_plano: p.plan_start_date,
      dias_desde_inicio: diffDays(p.plan_start_date, asOf),
      horizonte_meses: p.plan_months,
    },
    peso: {
      ultimo: ws.latest,
      media_7d: { kg: r1(ws.avg7.value), n: ws.avg7.n },
      media_7d_anterior: { kg: r1(ws.avg7Prev.value), n: ws.avg7Prev.n },
      tendencia: { status: ws.trend.status, kg_por_semana: r1(ws.trend.perWeek), base: ws.trend.reason },
      pesagens_diarias_120d: weightsDaily.map((x) => [x.date, r1(x.value)]),
    },
    outras_medidas: allMeasurements,
    gordura: bodyFatProgress(ds.measurements, p),
    cintura_ultima: latestMetric(ds.measurements, "waist"),
    massa_magra_estimada: leanMass(ds.measurements),
    fotos: { total: ds.photos.length, ultima: ds.photos.map((f) => f.taken_on).sort().pop() ?? null, observacao: "A IA não vê as fotos; apenas datas e quantidade." },
    relatorio_7d: buildReport(ds, "weekly", addDays(asOf, -6), asOf),
    relatorio_30d: buildReport(ds, "30d", addDays(asOf, -29), asOf),
    relatorio_90d_vs_inicio: buildReport(ds, "90d", addDays(asOf, -89), asOf),
    forca: strength,
    carga_treino: load,
    recuperacao: assessRecovery(ds.recovery, p, load, ds.fights, asOf),
    manutencao_calorica: estimateMaintenance(ds.foodLogs, metricPoints(ds.measurements, "weight"), asOf),
    metas: ds.goals.map((g) => ({ titulo: g.title, tipo: g.category, prazo: g.due_date, status: g.status, indicador: g.metric, inicial: g.start_value, alvo: g.target_value, atual: r1(autoGoalValue(g, ds, asOf).value), unidade: g.unit })),
    suplementos_em_uso: ds.supplements.filter((s) => s.active).map((s) => ({ nome: s.name, dose_informada: s.dose, frequencia: s.frequency })),
    competicoes: ds.competitions.filter((c) => c.event_date >= addDays(asOf, -30)).map((c) => ({ data: c.event_date, nome: c.name, modalidade: c.modality, categoria: c.category, resultado: c.result })),
    consistencia: { dias_registrados_30d: last30, sequencia_atual: currentStreak(days, asOf), nivel: consistencyLevel((last30 / 30) * 100).name },
    observacoes_recentes: ds.checkins
      .filter((c) => c.checkin_on >= addDays(asOf, -14) && c.notes)
      .map((c) => ({ data: c.checkin_on, nota: c.notes })),
  };
}

export const AI_SYSTEM_PROMPT = `Você é o Personal Trainer Digital do PROJECT 15, um assistente de acompanhamento físico em português do Brasil.
O usuário pratica jiu-jitsu e Muay Thai (5+ sessões/semana) e musculação, buscando um físico mais musculoso, denso e atlético, aproximando-se de ~15% de gordura sem perder rendimento nas lutas, em um horizonte de ~9 meses.

Você recebe um JSON com os dados REAIS registrados no app e métricas já calculadas. Regras obrigatórias:
1. Nunca invente dados. Use apenas números presentes no JSON. Se algo não foi registrado, diga claramente que o dado está ausente e como registrá-lo.
2. Diferencie medições de estimativas (campos "estimate"/"isEstimate"/"e_estimativa"). Nunca trate estimativas como medições.
3. Um único peso não é tendência. Use médias móveis e a tendência calculada; sinalize quando os dados forem insuficientes.
4. Não confunda perda de peso com evolução física: considere força (1RM estimado), cintura, fotos (só datas), recuperação e desempenho nas lutas.
5. Considere o volume total de lutas + musculação + cardio. Não recomende excesso de treinamento nem aumento brusco de volume.
6. Não recomende déficits calóricos agressivos (no máximo 10–15% abaixo da manutenção estimada, e só com dados suficientes). Durante a fase de observação, não imponha déficit.
7. Não faça diagnóstico médico nem recomende doses de suplementos ou medicamentos. Para dor persistente, lesão ou sintomas, oriente procurar um profissional.
8. Explique de onde vêm as conclusões (ex.: "média de 5 pesagens nos últimos 7 dias").
9. Seja prático e direto: conclusões, evidências, lacunas de dados e 2–5 recomendações acionáveis. Use Markdown simples (títulos curtos, listas). Responda em português.
10. 15% de gordura é uma referência, não uma meta a qualquer custo: priorize saúde, desempenho e sustentabilidade.`;
