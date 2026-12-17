import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { BASIC_STRENGTH_ROUTINE, exerciseVideo } from "../../routines";

describe("rotina Força Básica", () => {
  it("3 treinos em Sex/Sáb/Dom (Seg–Qui é jiu-jitsu 2x/dia), PSE nunca acima de 8", () => {
    expect(BASIC_STRENGTH_ROUTINE.map((d) => d.weekday)).toEqual([5, 6, 0]);
    for (const d of BASIC_STRENGTH_ROUTINE) {
      for (const it of d.items) {
        const pse = Number(/PSE (\d+)/.exec(it.notes)?.[1]);
        expect(pse).toBeLessThanOrEqual(8);
        expect(it.repMin).toBeLessThanOrEqual(it.repMax);
      }
    }
  });

  it("não contém afundo e mantém os básicos", () => {
    const names = BASIC_STRENGTH_ROUTINE.flatMap((d) => d.items.map((i) => i.name));
    expect(names.some((n) => /afundo|passada/i.test(n))).toBe(false);
    for (const n of ["Agachamento livre", "Supino reto com barra", "Levantamento terra", "Barra fixa", "Remada curvada com barra", "Farmer's walk", "Leg press"]) expect(names).toContain(n);
  });

  it("seed SQL de novas contas está em sincronia com a rotina do app", () => {
    const sql = readFileSync("supabase/migrations/20261217000000_fighter_strength_3x.sql", "utf8");
    for (const d of BASIC_STRENGTH_ROUTINE) {
      expect(sql).toContain(`"${d.name}"`);
      for (const it of d.items) expect(sql).toContain(`"${it.name.replace(/'/g, "''")}"`);
    }
  });

  it("principais em poucas repetições (força sem ganhar peso) e só um dia pesado de pernas por vez", () => {
    for (const d of BASIC_STRENGTH_ROUTINE) expect(d.items[0].repMax).toBeLessThanOrEqual(d.weekday === 0 ? 10 : 6);
    const dom = BASIC_STRENGTH_ROUTINE.find((d) => d.weekday === 0)!;
    expect(dom.items.map((i) => i.name)).not.toContain("Agachamento livre");
    expect(dom.items.map((i) => i.name)).not.toContain("Levantamento terra");
  });

  it("vídeo: usa link das notas ou busca no YouTube", () => {
    expect(exerciseVideo({ name: "Levantamento terra", notes: "ver https://youtu.be/abc123 antes" })).toEqual({ url: "https://youtu.be/abc123", custom: true });
    const v = exerciseVideo({ name: "Levantamento terra", notes: null })!;
    expect(v.custom).toBe(false);
    expect(v.url).toContain("youtube.com/results?search_query=Levantamento%20terra");
  });
});
