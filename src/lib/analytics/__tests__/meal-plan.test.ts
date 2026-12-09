import { describe, expect, it } from "vitest";
import { SLOTS, WEEK_PLAN, dayPlanFor, dayRange, mealsOfDay, sumItems, weeklyAverageKcal } from "../../meal-plan";

const day = (id: string) => WEEK_PLAN.find((d) => d.id === id)!;

describe("cardápio por dia da semana", () => {
  it("cobre os 7 dias, um plano por dia", () => {
    expect(new Set(WEEK_PLAN.map((d) => d.weekday)).size).toBe(7);
    expect(dayPlanFor(2).id).toBe("ter");
    expect(dayPlanFor(0).id).toBe("dom");
  });

  it("média semanal em torno de 1.950 kcal (déficit moderado para ~63 kg)", () => {
    const avg = weeklyAverageKcal();
    expect(avg).toBeGreaterThan(1850);
    expect(avg).toBeLessThan(2050);
  });

  it("no máximo 1 pão francês por refeição", () => {
    for (const slot of Object.values(SLOTS)) for (const o of slot.options) for (const i of o.items) if (i.name === "Pão francês") expect(i.qty).toBeLessThanOrEqual(1);
  });

  it("terça e quinta (luta + musculação) têm mais comida que domingo", () => {
    const mid = (id: string) => {
      const r = dayRange(day(id));
      return (r.kcal[0] + r.kcal[1]) / 2;
    };
    expect(mid("ter")).toBeGreaterThan(mid("seg"));
    expect(mid("qui")).toBeGreaterThan(mid("dom"));
  });

  it("treino à noite: entra pós-treino, sai a ceia, total parecido", () => {
    const seg = day("seg");
    const normal = mealsOfDay(seg, false).map((m) => m.slot);
    const noite = mealsOfDay(seg, true).map((m) => m.slot);
    expect(normal).toContain("ceia");
    expect(normal).not.toContain("pos");
    expect(noite).toContain("pos");
    expect(noite).not.toContain("ceia");
    const a = dayRange(seg, false);
    const b = dayRange(seg, true);
    expect(Math.abs(b.kcal[0] - a.kcal[0])).toBeLessThan(120);
  });

  it("proteína diária ≥ 1,6 g/kg (65 kg) em qualquer dia e combinação", () => {
    for (const d of WEEK_PLAN) for (const n of [false, true]) expect(dayRange(d, n).protein[0]).toBeGreaterThanOrEqual(1.6 * 65);
  });

  it("nenhum dia passa de ~2.200 kcal nem fica abaixo de ~1.700", () => {
    for (const d of WEEK_PLAN) {
      const r = dayRange(d);
      expect(r.kcal[1]).toBeLessThan(2250);
      expect(r.kcal[0]).toBeGreaterThan(1700);
    }
  });

  it("medidas caseiras (sem gramas) e refeições principais com proteína", () => {
    for (const [key, slot] of Object.entries(SLOTS)) {
      for (const o of slot.options) {
        for (const i of o.items) expect(i.unit).not.toMatch(/^\d*\s*g$|gramas?/i);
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

  it("lanche (usado como pré-treino à tarde/noite) prioriza carboidrato", () => {
    for (const k of ["lanche"] as const) {
      for (const o of SLOTS[k].options) {
        const s = sumItems(o.items);
        expect(s.carbs_g * 4).toBeGreaterThan(s.kcal * 0.5);
      }
    }
  });
});
