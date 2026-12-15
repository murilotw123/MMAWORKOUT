import type { Dataset } from "./analytics/dataset";
import type { useMutate } from "./data/hooks";
import { formatDate } from "./dates";
import { PLAN_B } from "./meal-plan";
import { fmtNum } from "./units";

type GoalRow = Dataset["goals"][number];
type Mutate = ReturnType<typeof useMutate>;

export const isPlanBGoal = (g: GoalRow) => g.status === "active" && g.title.startsWith("Plano B");

/** Já existe medição real (não estimativa) dessa métrica a partir da data base do Plano B? */
const hasRealSince = (ds: Dataset, metric: string) =>
  ds.measurements.some((x) => x.metric === metric && x.measured_on >= PLAN_B.baselineDate && !x.is_estimate);

/** Peso e % de gordura reais já registrados a partir de 15/12 (pelo app ou à mão)? */
export function planBBaselineRegistered(ds: Dataset): boolean {
  return hasRealSince(ds, "weight") && hasRealSince(ds, "body_fat");
}

export function planBActive(ds: Dataset): boolean {
  return ds.goals.some((g) => isPlanBGoal(g) && g.metric === "weight");
}

export function planBConfirmMessage(ds?: Dataset): string {
  if (ds && planBBaselineRegistered(ds))
    return `Sua medição real já está registrada. Cria as metas ${PLAN_B.weightTargetKg} kg até ${formatDate(PLAN_B.weightDueDate, { withYear: true })} e ${PLAN_B.bodyFatTargetPct}% de gordura até ${formatDate(PLAN_B.bodyFatDueDate, { withYear: true })}, atualiza seu perfil e pausa metas de peso anteriores.`;
  return `Registra a medição de ${formatDate(PLAN_B.baselineDate, { withYear: true })}: ${fmtNum(PLAN_B.baselineWeightKg)} kg e ${fmtNum(PLAN_B.baselineBodyFatPct)}% de gordura (${PLAN_B.baselineMethod}). Cria as metas ${PLAN_B.weightTargetKg} kg até ${formatDate(PLAN_B.weightDueDate, { withYear: true })} e ${PLAN_B.bodyFatTargetPct}% de gordura até ${formatDate(PLAN_B.bodyFatDueDate, { withYear: true })}, atualiza seu perfil e pausa metas de peso anteriores.`;
}

/**
 * Registra a medição base, cria as metas do Plano B (sem duplicar), pausa metas de peso
 * anteriores (exceto competição) e atualiza o perfil. Idempotente.
 */
export async function activatePlanBData(ds: Dataset, m: Mutate, updateProfile: (v: Record<string, unknown>) => Promise<unknown>) {
  const rows = [];
  if (!hasRealSince(ds, "weight"))
    rows.push({ measured_on: PLAN_B.baselineDate, metric: "weight" as const, value: PLAN_B.baselineWeightKg, unit: "kg", method: PLAN_B.baselineMethod, is_estimate: false, notes: "Medição base do Plano B.", custom_name: null });
  if (!hasRealSince(ds, "body_fat"))
    rows.push({ measured_on: PLAN_B.baselineDate, metric: "body_fat" as const, value: PLAN_B.baselineBodyFatPct, unit: "%", method: PLAN_B.baselineMethod, is_estimate: false, notes: "Medição base do Plano B (média, manhã em jejum).", custom_name: null });
  if (rows.length) await m.insert("body_measurements", rows);

  const realStart = (metric: string, fallback: number) => {
    const r = ds.measurements.filter((x) => x.metric === metric && x.measured_on >= PLAN_B.baselineDate && !x.is_estimate).sort((a, b) => a.measured_on.localeCompare(b.measured_on))[0];
    return r ? Number(r.value) : fallback;
  };
  if (!planBActive(ds)) {
    for (const old of ds.goals.filter((x) => x.status === "active" && x.metric === "weight" && !isPlanBGoal(x) && !x.title.startsWith("Competição"))) {
      await m.update("goals", old.id, { status: "paused" });
    }
    const base = { category: "primary" as const, horizon: "custom" as const, direction: "decrease" as const, current_value: null, start_date: PLAN_B.baselineDate, status: "active" as const, completed_at: null };
    await m.insert("goals", [
      {
        ...base,
        title: `Plano B · chegar a ${PLAN_B.weightTargetKg} kg`,
        description: "Secagem (sem carboidrato à noite) até ~62 kg, ~0,45 kg/semana, mantendo força. Depois manutenção até março. Pluma IBJJF sem corte de peso.",
        metric: "weight",
        unit: "kg",
        start_value: realStart("weight", PLAN_B.baselineWeightKg),
        target_value: PLAN_B.weightTargetKg,
        due_date: PLAN_B.weightDueDate,
      },
      {
        ...base,
        title: `Plano B · ~${PLAN_B.bodyFatTargetPct}% de gordura`,
        description: "Medida na Omron, manhã em jejum, média de 3 dias, a cada 2 semanas.",
        metric: "body_fat",
        unit: "%",
        start_value: realStart("body_fat", PLAN_B.baselineBodyFatPct),
        target_value: PLAN_B.bodyFatTargetPct,
        due_date: PLAN_B.bodyFatDueDate,
      },
    ]);
  }
  await updateProfile({ target_weight_kg: PLAN_B.weightTargetKg, target_body_fat_pct: PLAN_B.bodyFatTargetPct, onboarding_reviewed: true });
}
