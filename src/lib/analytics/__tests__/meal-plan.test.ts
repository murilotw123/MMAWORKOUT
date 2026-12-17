import { describe, expect, it } from "vitest";
import { SLOTS, WEEK_PLAN, dayPlanFor, dayRange, mealsOfDay, sumItems, weeklyAverageKcal } from "../../meal-plan";

const day = (id: string) => WEEK_PLAN.find((d) => d.id === id)!;

describe("cardápio por dia da semana", () => {
  it("cobre os 7 dias, um plano por dia", () => {
    expect(new Set(WEEK_PLAN.map((d) => d.weekday)).size).toBe(7);
    expect(dayPlanFor(2).id).toBe("ter");
    expect(dayPlanFor(0).id).toBe("dom");
  });

  it("média semanal em torno de 1.750 kcal (corte do carboidrato da noite)", () => {
    const avg = weeklyAverageKcal();
    expect(avg).toBeGreaterThan(1680);
    expect(avg).toBeLessThan(1850);
  });

  it("no máximo 1 pão francês por refeição", () => {
    for (const slot of Object.values(SLOTS)) for (const o of slot.options) for (const i of o.items) if (i.name === "Pão francês") expect(i.qty).toBeLessThanOrEqual(1);
  });

  it("Seg–Qui (jiu-jitsu 7h e 18–19h): almoço reforçado, pré-treino à tarde e pós-treino da noite sem carboidrato", () => {
    for (const id of ["seg", "ter", "qua", "qui"]) {
      const d = day(id);
      expect(d.nightOptional).toBeFalsy();
      const slots = mealsOfDay(d, false).map((m) => m.slot);
      expect(slots).toEqual(["cafePos", "almocoPos", "lanche", "posNoite", "jantar"]);
    }
    const mid = (id: string) => {
      const r = dayRange(day(id));
      return (r.kcal[0] + r.kcal[1]) / 2;
    };
    expect(mid("seg")).toBeGreaterThan(mid("sex"));
  });

  it("musculação Sex/Sáb/Dom com pré e pós-treino", () => {
    for (const id of ["sex", "sab", "dom"]) {
      const d = day(id);
      expect(d.trainings[0]).toMatch(/^Musculação/);
      const slots = mealsOfDay(d, false).map((m) => m.slot);
      expect(slots).toContain("lanche");
      expect(slots.some((s) => s === "pos" || s === "posNoite")).toBe(true);
    }
  });

  it("proteína diária ≥ 1,6 g/kg (65 kg) em qualquer dia e combinação", () => {
    for (const d of WEEK_PLAN) for (const n of [false, true]) expect(dayRange(d, n).protein[0]).toBeGreaterThanOrEqual(1.6 * 65);
  });

  it("nenhum dia passa de ~2.050 kcal nem fica abaixo de ~1.550", () => {
    for (const d of WEEK_PLAN) {
      const r = dayRange(d);
      expect(r.kcal[1]).toBeLessThan(2050);
      expect(r.kcal[0]).toBeGreaterThan(1550);
    }
  });

  it("todo item tem gramatura e refeições principais com proteína", () => {
    for (const [key, slot] of Object.entries(SLOTS)) {
      for (const o of slot.options) {
        for (const i of o.items) expect(i.grams).toBeGreaterThan(0);
        expect(sumItems(o.items).protein_g).toBeGreaterThan(8);
        void key;
      }
    }
  });

  it("manhãs de luta (7h) não têm pré-treino; o café vem logo depois", () => {
    for (const id of ["seg", "ter", "qua", "qui"]) {
      const slots = mealsOfDay(day(id), false).map((m) => m.slot);
      expect(slots[0]).toBe("cafePos");
    }
  });

  it("4 semanas de secagem: jantar, ceia e pós-treino da noite sem carboidrato (≤ 15 g por opção)", () => {
    for (const k of ["jantar", "ceia", "posNoite"] as const) {
      for (const o of SLOTS[k].options) {
        expect(sumItems(o.items).carbs_g).toBeLessThanOrEqual(15);
        for (const i of o.items) expect(i.name).not.toMatch(/arroz|pão|batata|macarrão|tapioca|banana|aveia/i);
      }
    }
    for (const d of WEEK_PLAN) {
      for (const n of [false, true]) {
        for (const m of mealsOfDay(d, n)) if (m.slot === "pos") expect(m.when).not.toMatch(/noite/i);
      }
    }
  });

  it("lanche (usado como pré-treino à tarde/noite) prioriza carboidrato", () => {
    for (const k of ["lanche"] as const) {
      for (const o of SLOTS[k].options) {
        const s = sumItems(o.items);
        expect(s.carbs_g * 4).toBeGreaterThan(s.kcal * 0.5);
      }
    }
  });
});

import { weightGoalStatus } from "../weight-goal";
import { measurement } from "./fixtures";
import { addDays } from "../../dates";

describe("rumo aos 62 kg", () => {
  const D = "2026-12-11";
  it("sem pesagens: pede registros", () => {
    expect(weightGoalStatus([], 62, D).pace).toBe("insufficient");
  });
  it("calcula o que falta e o prazo no ritmo seguro", () => {
    const ms = [0, 1, 2, 3].map((i) => measurement("weight", addDays(D, -i), 64));
    const s = weightGoalStatus(ms, 62, D);
    expect(s.basis).toBe("avg7");
    expect(s.remaining).toBeCloseTo(2);
    expect(s.weeks).toEqual([4, 7]);
  });
  it("identifica ritmo certo, lento e rápido demais", () => {
    const series = (perDay: number) => Array.from({ length: 14 }, (_, i) => measurement("weight", addDays(D, -13 + i), 64 + perDay * i));
    expect(weightGoalStatus(series(-0.06), 62, D).pace).toBe("on_track");
    expect(weightGoalStatus(series(0), 62, D).pace).toBe("slow");
    expect(weightGoalStatus(series(-0.15), 62, D).pace).toBe("too_fast");
  });
});

import { deadlinePlan } from "../weight-goal";

describe("plano de 4 semanas até 62 kg", () => {
  const S = "2026-12-11";
  const DUE = "2027-01-08";
  it("metas semanais lineares de 64 → 62", () => {
    const p = deadlinePlan(64, S, DUE, 62, 64, S);
    expect(p.weeksTotal).toBe(4);
    expect(p.checkpoints.map((c) => c.weight)).toEqual([63.5, 63, 62.5, 62]);
    expect(p.neededPerWeek).toBeCloseTo(0.5);
    expect(p.status).toBe("on_plan");
  });
  it("detecta atraso, adiantamento e prazo arriscado", () => {
    expect(deadlinePlan(64, S, DUE, 62, 63.5, "2026-12-25").status).toBe("behind");
    expect(deadlinePlan(64, S, DUE, 62, 62.2, "2026-12-25").status).toBe("ahead");
    expect(deadlinePlan(64, S, DUE, 62, 63.9, "2027-01-04").status).toBe("risky");
    expect(deadlinePlan(64, S, DUE, 62, 61.9, "2027-01-04").status).toBe("done");
  });
  it("sem pesagens pede registros", () => {
    expect(deadlinePlan(64, S, DUE, 62, null, S).status).toBe("no_data");
  });
});

describe("gramaturas", () => {
  it("gramas proporcionais à quantidade (ex.: 5 colheres de arroz ≈ 125 g, 1 filé de frango ≈ 120 g)", () => {
    const almoco = SLOTS.almoco.options[0].items;
    expect(almoco.find((i) => i.name.startsWith("Arroz"))!.grams).toBe(125);
    expect(almoco.find((i) => i.name.startsWith("Peito de frango"))!.grams).toBe(120);
  });
  it("fim de semana marcado como flexível; dias úteis com gramatura", () => {
    expect(WEEK_PLAN.filter((d) => d.weekend).map((d) => d.id).sort()).toEqual(["dom", "sab"]);
  });
});

import { recommendedMode } from "../../meal-plan";

describe("fases: secagem × manutenção (rotina 63–64 kg)", () => {
  it("acima de 64,2 kg ou com competição ativa → secagem; na faixa → manutenção", () => {
    expect(recommendedMode(65.5, false)).toBe("secagem");
    expect(recommendedMode(63.6, false)).toBe("manutencao");
    expect(recommendedMode(63.6, true)).toBe("secagem");
    expect(recommendedMode(null, false)).toBe("manutencao");
  });
  it("manutenção ~2.050 kcal, ~250–350 kcal acima da secagem, com carboidrato à noite", () => {
    const sec = weeklyAverageKcal("secagem");
    const man = weeklyAverageKcal("manutencao");
    expect(man).toBeGreaterThan(1950);
    expect(man).toBeLessThan(2200);
    expect(man - sec).toBeGreaterThan(200);
    const seg = mealsOfDay(WEEK_PLAN.find((d) => d.id === "seg")!, false, "manutencao").map((m) => m.slot);
    expect(seg).toContain("jantarMant");
    expect(seg).toContain("pos");
    expect(seg).not.toContain("jantar");
    const carbsJantar = Math.max(...SLOTS.jantarMant.options.map((o) => sumItems(o.items).carbs_g));
    expect(carbsJantar).toBeGreaterThan(30);
  });
});
