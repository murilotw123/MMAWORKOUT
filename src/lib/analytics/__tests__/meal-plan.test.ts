import { describe, expect, it } from "vitest";
import { MEAL_PLAN, dailyRange, sumItems } from "../../meal-plan";

describe("cardápio de recomposição", () => {
  it("proteína diária dentro da faixa de pesquisa (≥ 1,6 g/kg para 65 kg) em qualquer combinação", () => {
    expect(dailyRange(true).protein[0]).toBeGreaterThanOrEqual(1.6 * 65);
    expect(dailyRange(false).protein[0]).toBeGreaterThanOrEqual(1.6 * 65);
  });

  it("dia de treino em torno de 2.200 kcal (±150) em qualquer combinação", () => {
    const t = dailyRange(true);
    expect(t.kcal[0]).toBeGreaterThanOrEqual(2050);
    expect(t.kcal[1]).toBeLessThanOrEqual(2350);
    expect(dailyRange(false).kcal[0]).toBeGreaterThan(1800);
  });

  it("toda refeição tem proteína e medidas caseiras (sem gramas)", () => {
    for (const m of MEAL_PLAN) {
      for (const o of m.options) {
        expect(sumItems(o.items).protein_g).toBeGreaterThan(8);
        for (const i of o.items) expect(i.unit).not.toMatch(/^\d*\s*g$|gramas?/i);
      }
    }
  });

  it("pré-treino prioriza carboidrato", () => {
    const pre = MEAL_PLAN.find((m) => m.key === "pre")!;
    for (const o of pre.options) {
      const s = sumItems(o.items);
      expect(s.carbs_g * 4).toBeGreaterThan(s.kcal * 0.5);
    }
  });
});
