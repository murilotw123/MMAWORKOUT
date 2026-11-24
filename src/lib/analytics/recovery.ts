import { addDays, today } from "../dates";
import type { FightSession, Profile, RecoveryLog } from "../types";
import { mean, nonNull } from "./stats";
import type { LoadSummary } from "./training";

export type RecoveryStatus = "green" | "yellow" | "red" | "insufficient";

export type RecoveryFactor = {
  label: string;
  value: string;
  level: "good" | "warn" | "bad" | "info";
  detail: string;
};

export type RecoveryAssessment = {
  status: RecoveryStatus;
  title: string;
  summary: string;
  factors: RecoveryFactor[];
  logsUsed: number;
  disclaimer: string;
};

const DISCLAIMER =
  "Indicador calculado a partir dos seus registros (sono, fadiga, dor, estresse, motivação, FC de repouso e carga de treino). Não é diagnóstico médico. Em caso de dor persistente, lesão ou sintomas incomuns, procure um profissional de saúde.";

/**
 * Classificação de recuperação com regras transparentes.
 * VERMELHO exige sinais persistentes: 2+ fatores ruins, ou 1 ruim + 2 de atenção.
 */
export function assessRecovery(
  logs: RecoveryLog[],
  profile: Profile | null,
  load: LoadSummary | null,
  fights: FightSession[],
  asOf = today(),
): RecoveryAssessment {
  const from7 = addDays(asOf, -6);
  const last7 = logs.filter((l) => l.logged_on >= from7 && l.logged_on <= asOf);
  const factors: RecoveryFactor[] = [];

  if (last7.length < 3) {
    return {
      status: "insufficient",
      title: "Dados insuficientes",
      summary: `Há ${last7.length} registro(s) de recuperação nos últimos 7 dias. Registre sono e sensações em pelo menos 3 dias para gerar o indicador.`,
      factors,
      logsUsed: last7.length,
      disclaimer: DISCLAIMER,
    };
  }

  const avg = (k: keyof RecoveryLog) => mean(nonNull(last7.map((l) => l[k] as number | null)).map(Number));
  const sleepTarget = profile?.sleep_target_hours ?? 7.5;

  const sleep = avg("sleep_hours");
  if (sleep !== null) {
    const level = sleep < 6 ? "bad" : sleep < Math.min(7, sleepTarget) ? "warn" : "good";
    factors.push({ label: "Sono médio", value: `${sleep.toFixed(1)} h`, level, detail: level === "good" ? `Dentro do esperado (meta ${sleepTarget} h).` : `Abaixo da meta de ${sleepTarget} h.` });
  }
  const quality = avg("sleep_quality");
  if (quality !== null) {
    const level = quality <= 2 ? "bad" : quality < 3 ? "warn" : "good";
    factors.push({ label: "Qualidade do sono", value: `${quality.toFixed(1)}/5`, level, detail: level === "good" ? "Boa." : "Qualidade baixa reportada." });
  }
  const fatigue = avg("muscle_fatigue");
  if (fatigue !== null) {
    const level = fatigue >= 4 ? "bad" : fatigue >= 3.3 ? "warn" : "good";
    factors.push({ label: "Fadiga muscular", value: `${fatigue.toFixed(1)}/5`, level, detail: level === "good" ? "Controlada." : "Fadiga elevada nos últimos dias." });
  }
  const soreness = avg("soreness");
  if (soreness !== null) {
    const level = soreness >= 4 ? "bad" : soreness >= 3.3 ? "warn" : "good";
    factors.push({ label: "Dor muscular", value: `${soreness.toFixed(1)}/5`, level, detail: level === "good" ? "Baixa." : "Dor muscular elevada." });
  }
  const stress = avg("stress");
  if (stress !== null) {
    const level = stress >= 4.3 ? "bad" : stress >= 3.5 ? "warn" : "good";
    factors.push({ label: "Estresse", value: `${stress.toFixed(1)}/5`, level, detail: level === "good" ? "Sob controle." : "Estresse alto atrapalha a recuperação." });
  }
  const motivation = avg("motivation");
  if (motivation !== null) {
    const level = motivation <= 1.7 ? "bad" : motivation <= 2.5 ? "warn" : "good";
    factors.push({ label: "Motivação", value: `${motivation.toFixed(1)}/5`, level, detail: level === "good" ? "Boa." : "Motivação baixa pode indicar cansaço acumulado." });
  }
  const energy = avg("wake_energy");
  if (energy !== null) {
    const level = energy <= 1.7 ? "bad" : energy <= 2.5 ? "warn" : "good";
    factors.push({ label: "Disposição ao acordar", value: `${energy.toFixed(1)}/5`, level, detail: level === "good" ? "Boa." : "Acordando com pouca disposição." });
  }

  // FC de repouso vs. linha de base de 28 dias (exclui a última semana)
  const baseLogs = logs.filter((l) => l.logged_on >= addDays(asOf, -34) && l.logged_on < from7 && l.resting_hr);
  const rhr7 = mean(nonNull(last7.map((l) => l.resting_hr)).map(Number));
  if (rhr7 !== null && baseLogs.length >= 7) {
    const base = mean(baseLogs.map((l) => Number(l.resting_hr)))!;
    const delta = rhr7 - base;
    const level = delta >= 8 ? "bad" : delta >= 5 ? "warn" : "good";
    factors.push({ label: "FC de repouso", value: `${rhr7.toFixed(0)} bpm (${delta >= 0 ? "+" : ""}${delta.toFixed(0)})`, level, detail: `Comparado à sua média anterior de ${base.toFixed(0)} bpm.` });
  } else if (rhr7 !== null) {
    factors.push({ label: "FC de repouso", value: `${rhr7.toFixed(0)} bpm`, level: "info", detail: "Ainda sem linha de base suficiente (7+ registros anteriores) para comparar." });
  }

  if (load && load.acwr !== null) {
    const level = load.status === "very_high" ? "bad" : load.status === "high" ? "warn" : "good";
    factors.push({ label: "Carga de treino", value: `${(load.acwr * 100).toFixed(0)}% da média`, level, detail: load.explanation });
  }

  // Desempenho nas lutas: queda recente vs. 3 semanas anteriores
  const perfRecent = mean(nonNull(fights.filter((f) => f.performed_on >= from7 && f.performed_on <= asOf).map((f) => f.performance)));
  const perfPrev = mean(nonNull(fights.filter((f) => f.performed_on >= addDays(asOf, -27) && f.performed_on < from7).map((f) => f.performance)));
  if (perfRecent !== null && perfPrev !== null) {
    const drop = perfPrev - perfRecent;
    const level = drop >= 2 ? "bad" : drop >= 1.2 ? "warn" : "good";
    factors.push({ label: "Desempenho nas lutas", value: `${perfRecent.toFixed(1)}/10`, level, detail: drop > 0 ? `${drop.toFixed(1)} ponto(s) abaixo das semanas anteriores.` : "Mantido ou melhor que nas semanas anteriores." });
  }

  const bad = factors.filter((f) => f.level === "bad").length;
  const warn = factors.filter((f) => f.level === "warn").length;
  let status: RecoveryStatus = "green";
  if (bad >= 2 || (bad >= 1 && warn >= 2)) status = "red";
  else if (bad >= 1 || warn >= 1) status = "yellow";

  const titles = { green: "Boa recuperação", yellow: "Atenção", red: "Sinais de sobrecarga", insufficient: "" } as const;
  const summaries = {
    green: "Sono, sensações e carga de treino estão equilibrados. Mantenha a consistência.",
    yellow: "Alguns sinais merecem atenção. Priorize sono e evite aumentar volume ou intensidade nos próximos dias.",
    red: "Vários sinais de recuperação ruim ao mesmo tempo. Considere reduzir volume/intensidade, priorizar descanso e observar a evolução. Se persistir, procure orientação profissional.",
    insufficient: "",
  } as const;

  return { status, title: titles[status], summary: summaries[status], factors, logsUsed: last7.length, disclaimer: DISCLAIMER };
}
