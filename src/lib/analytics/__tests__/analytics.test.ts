import { describe, expect, it } from "vitest";
import { addDays } from "../../dates";
import { bodyFatProgress, latestMetric, leanMass, weightSummary } from "../body";
import { currentStreak, longestStreak, strengthAdherence } from "../consistency";
import { estimateMaintenance, nutritionSummary } from "../nutrition";
import { assessRecovery } from "../recovery";
import { buildReport } from "../reports";
import { movingAverage, trend } from "../stats";
import { cardioAdvice, e1rm, exerciseHistory, loadEntries, loadSummary, personalRecords, strengthProgress, suggestProgression } from "../training";
import { dataset, fight, measurement, profile, recovery, session, set } from "./fixtures";
import type { FoodLog, WorkoutTemplate } from "../../types";

const D0 = "2026-03-01";

describe("tendências e médias", () => {
  it("um único peso nunca é tendência", () => {
    const t = trend([{ date: D0, value: 65 }]);
    expect(t.status).toBe("insufficient");
    expect(movingAverage([{ date: D0, value: 65 }])).toEqual([]);
  });

  it("detecta queda com dados suficientes", () => {
    const pts = Array.from({ length: 10 }, (_, i) => ({ date: addDays(D0, i * 2), value: 66 - i * 0.1 }));
    const t = trend(pts, { minPoints: 5, minSpanDays: 10, stableBand: 0.1 });
    expect(t.status).toBe("down");
    expect(t.perWeek!).toBeCloseTo(-0.35, 2);
  });

  it("média móvel exige 3 registros na janela", () => {
    const pts = [65, 65.4, 64.8, 65.2].map((v, i) => ({ date: addDays(D0, i), value: v }));
    const ma = movingAverage(pts, 7, 3);
    expect(ma).toHaveLength(2);
    expect(ma[0].value).toBeCloseTo(65.067, 2);
  });
});

describe("composição corporal", () => {
  it("prioriza medições reais sobre estimativas", () => {
    const ms = [measurement("weight", "2026-03-10", 65, true), measurement("weight", "2026-03-05", 66.2)];
    expect(latestMetric(ms, "weight")).toMatchObject({ value: 66.2, isEstimate: false });
  });

  it("massa magra só com medições reais próximas", () => {
    expect(leanMass([measurement("weight", D0, 65), measurement("body_fat", D0, 20, true)])).toBeNull();
    expect(leanMass([measurement("weight", D0, 65), measurement("body_fat", addDays(D0, 20), 20)])).toBeNull();
    const lm = leanMass([measurement("weight", D0, 65), measurement("body_fat", addDays(D0, 2), 20)]);
    expect(lm!.value).toBeCloseTo(52);
    expect(lm!.isEstimate).toBe(true);
  });

  it("progresso de gordura sinaliza estimativas", () => {
    const p = bodyFatProgress([measurement("body_fat", D0, 20, true)], profile);
    expect(p.currentIsEstimate).toBe(true);
    expect(p.pct).toBe(0);
    // Com medições reais, o ponto de partida é a primeira medição real (a estimativa é ignorada).
    const p2 = bodyFatProgress(
      [measurement("body_fat", D0, 20, true), measurement("body_fat", addDays(D0, 30), 21.3), measurement("body_fat", addDays(D0, 60), 18.15)],
      profile,
    );
    expect(p2.start).toBe(21.3);
    expect(p2.startIsEstimate).toBe(false);
    expect(p2.pct).toBeCloseTo(50);
  });

  it("resumo de peso usa só pesagens reais", () => {
    const s = weightSummary([measurement("weight", D0, 65, true)], D0);
    expect(s.avg7.n).toBe(0);
    expect(s.latest!.isEstimate).toBe(true);
  });
});

describe("musculação", () => {
  it("1RM de Epley", () => {
    expect(e1rm(100, 10)).toBeCloseTo(133.33, 1);
    expect(e1rm(100, 20)).toBeNull();
  });

  const build = (loads: [number, number][]) => {
    const sessions = loads.map((_, i) => session(addDays(D0, i * 7)));
    const sets = loads.flatMap(([w, r], i) => [set(sessions[i].id, "ex", w, r), set(sessions[i].id, "ex", w, r, { set_number: 2 })]);
    return { sessions, sets, hist: exerciseHistory("ex", sets, sessions) };
  };

  it("identifica evolução e PRs", () => {
    const { hist } = build([[40, 8], [40, 10], [42, 9], [44, 10], [46, 10]]);
    expect(strengthProgress(hist).status).toBe("improving");
    const pr = personalRecords(hist);
    expect(pr.maxWeight!.value).toBe(46);
  });

  it("identifica estagnação", () => {
    const { hist } = build([[40, 8], [50, 10], [48, 10], [49, 10], [48, 10], [50, 9]]);
    expect(strengthProgress(hist).status).toBe("stagnant");
  });

  it("poucos dados = insuficiente", () => {
    const { hist } = build([[40, 8], [42, 8]]);
    expect(strengthProgress(hist).status).toBe("insufficient");
  });

  it("dupla progressão: sugere subir só quando atinge o topo e recupera bem", () => {
    const { hist } = build([[40, 12]]);
    const plan = { sets: 3, rep_min: 8, rep_max: 12 };
    expect(suggestProgression(hist[0], plan, "green").kind).toBe("increase_load");
    expect(suggestProgression(hist[0], plan, "green").suggestedWeight).toBe(42);
    expect(suggestProgression(hist[0], plan, "red").kind).toBe("maintain");
    expect(suggestProgression(hist[0], plan, "yellow").kind).toBe("maintain");
    const { hist: h2 } = build([[40, 10]]);
    expect(suggestProgression(h2[0], plan, "green").kind).toBe("increase_reps");
  });
});

describe("carga e recuperação", () => {
  it("ACWR exige 21 dias de histórico", () => {
    const s = loadSummary(loadEntries([], [fight(D0)], []), D0);
    expect(s.status).toBe("insufficient");
    expect(s.acwr).toBeNull();
  });

  it("detecta pico de carga", () => {
    const fights = [];
    for (let i = 27; i >= 7; i -= 2) fights.push(fight(addDays(D0, -i), { duration_min: 60, intensity: 5 }));
    for (let i = 6; i >= 0; i--) fights.push(fight(addDays(D0, -i), { duration_min: 120, intensity: 9 }));
    const s = loadSummary(loadEntries([], fights, []), D0);
    expect(["high", "very_high"]).toContain(s.status);
    expect(s.restDays7).toBe(0);
  });

  it("recuperação: dados insuficientes com < 3 registros", () => {
    expect(assessRecovery([recovery(D0)], profile, null, [], D0).status).toBe("insufficient");
  });

  it("recuperação verde com bons sinais", () => {
    const logs = [0, 1, 2, 3].map((i) => recovery(addDays(D0, -i)));
    expect(assessRecovery(logs, profile, null, [], D0).status).toBe("green");
  });

  it("vermelho exige sinais persistentes; um sinal isolado = amarelo", () => {
    const one = [0, 1, 2].map((i) => recovery(addDays(D0, -i), { sleep_hours: 5.5 }));
    expect(assessRecovery(one, profile, null, [], D0).status).toBe("yellow");
    const many = [0, 1, 2].map((i) => recovery(addDays(D0, -i), { sleep_hours: 5.5, muscle_fatigue: 5, soreness: 4 }));
    const a = assessRecovery(many, profile, null, [], D0);
    expect(a.status).toBe("red");
    expect(a.factors.filter((f) => f.level === "bad").length).toBeGreaterThanOrEqual(2);
  });

  it("não sugere cardio com 5 lutas na semana", () => {
    const s = loadSummary(loadEntries([], [0, 1, 2, 3, 4].map((i) => fight(addDays(D0, -i))), []), D0);
    expect(cardioAdvice(s, 5, "green", true).recommend).toBe(false);
  });
});

describe("nutrição", () => {
  const log = (eaten_on: string, kcal: number | null, protein_g: number | null): FoodLog => ({
    id: Math.random().toString(), user_id: "u", created_at: "", updated_at: "", eaten_on, meal: "lunch", food_item_id: null,
    name: "x", quantity: 100, unit: "g", kcal, protein_g, carbs_g: 0, fat_g: 0, is_estimate: false, notes: null,
  });

  it("dias sem registro não contam como zero", () => {
    const s = nutritionSummary([log(D0, 2000, 120), log(addDays(D0, 2), 2400, 140)], D0, addDays(D0, 6), profile);
    expect(s.daysLogged).toBe(2);
    expect(s.avgKcal).toBe(2200);
    expect(s.avgProtein).toBe(130);
  });

  it("itens sem calorias excluem o dia da média calórica", () => {
    const s = nutritionSummary([log(D0, 2000, 120), log(addDays(D0, 1), null, 100)], D0, addDays(D0, 1), profile);
    expect(s.avgKcal).toBe(2000);
    expect(s.incompleteDays).toBe(1);
  });

  it("não estima manutenção sem dados suficientes", () => {
    const e = estimateMaintenance([log(D0, 2000, 100)], [{ date: D0, value: 65 }], D0);
    expect(e.status).toBe("insufficient");
    expect(e.maintenanceKcal).toBeNull();
  });

  it("estima manutenção com dados suficientes e sugere déficit moderado", () => {
    const logs: FoodLog[] = [];
    const weights = [];
    for (let i = 0; i < 28; i++) {
      const d = addDays(D0, -i);
      logs.push(log(d, 1200, 60), log(d, 1200, 60));
      if (i % 2 === 0) weights.push({ date: d, value: 65 });
    }
    const e = estimateMaintenance(logs, weights, D0);
    expect(e.status).toBe("estimated");
    expect(e.maintenanceKcal).toBe(2400);
    expect(e.suggestedRange![0]).toBeGreaterThanOrEqual(2400 * 0.85 - 10);
  });
});

describe("consistência", () => {
  it("sequência atual e maior sequência", () => {
    const days = new Set([D0, addDays(D0, -1), addDays(D0, -2), addDays(D0, -5)]);
    expect(currentStreak(days, D0)).toBe(3);
    expect(currentStreak(days, addDays(D0, 1))).toBe(3);
    expect(longestStreak(days)).toBe(3);
  });

  it("treinos acima do plano não inflam a adesão", () => {
    const templates = [2, 4].map((wd) => ({ id: `t${wd}`, user_id: "u", created_at: "", updated_at: "", name: "x", weekday: wd, position: 0, notes: null, active: true })) as WorkoutTemplate[];
    const sessions = Array.from({ length: 7 }, (_, i) => session(addDays("2026-03-02", i)));
    const ds = dataset({ templates, sessions, profile: { ...profile, plan_start_date: "2026-01-01" } });
    const a = strengthAdherence(ds, "2026-03-02", "2026-03-08");
    expect(a.planned).toBe(2);
    expect(a.done).toBe(2);
    expect(a.pct).toBe(100);
  });
});

describe("relatórios", () => {
  it("relatório vazio lista lacunas e não inventa números", () => {
    const r = buildReport(dataset(), "weekly", addDays(D0, -6), D0);
    expect(r.weight.avg).toBeNull();
    expect(r.weight.change).toBeNull();
    expect(r.nutrition.avgKcal).toBeNull();
    expect(r.gaps.length).toBeGreaterThan(2);
    expect(r.recommendations.length).toBeGreaterThan(0);
  });

  it("relatório com dados calcula variação de peso só quando confiável", () => {
    const ms = [];
    for (let i = 0; i < 14; i++) ms.push(measurement("weight", addDays(D0, -i), i < 7 ? 65 : 66));
    const r = buildReport(dataset({ measurements: ms }), "weekly", addDays(D0, -6), D0);
    expect(r.weight.reliable).toBe(true);
    expect(r.weight.change).toBeCloseTo(-1);
  });
});
