/**
* Cardápio por dia da semana rumo a ~62 kg (média ~1.850 kcal) — lutador rumo à categoria Pluma IBJJF (64 kg com kimono)
 * Recomposição corporal para lutador (~65 kg, jiu-jitsu/Muay Thai 5+x
 * por semana + musculação 4x). Medidas caseiras, sem gramatura.
 *
 * Referências usadas no planejamento:
 * - ISSN Position Stand: protein and exercise (2017) — 1,4–2,0 g/kg/dia para a maioria; doses a cada 3–4 h.
 * - ISSN Position Stand: diets and body composition (2017) — déficit sustentado e moderado preserva massa magra.
 * - Revisão de consensos (2025): déficit de 250–1000 kcal/dia, proteína 1,6–2,4 g/kg em 4–6 refeições.
 * - Revisões em esportes de combate: carboidrato é o principal combustível dos treinos e da refeição pré-treino.
 *
 * Valores nutricionais são APROXIMADOS (base: Tabela TACO/UNICAMP e rótulos médios) e
 * registrados no diário como estimativa — o peso real de cada porção varia.
 */
export type PlanItem = { name: string; qty: number; unit: string; grams: number; gUnit: "g" | "ml"; kcal: number; protein_g: number; carbs_g: number; fat_g: number };
export type PlanOption = { id: string; label: string; items: PlanItem[]; tip?: string };

// Porções caseiras de referência (valores por porção)
const F = {
  ovo: { name: "Ovo inteiro (cozido ou mexido)", unit: "unidade", grams: 50, gUnit: "g", kcal: 75, protein_g: 6.3, carbs_g: 0.6, fat_g: 5.3 },
  paoFrances: { name: "Pão francês", unit: "unidade", grams: 50, gUnit: "g", kcal: 150, protein_g: 4, carbs_g: 29, fat_g: 1.5 },
  paoIntegral: { name: "Pão de forma integral", unit: "fatia", grams: 25, gUnit: "g", kcal: 63, protein_g: 2.4, carbs_g: 12, fat_g: 1 },
  queijoMinas: { name: "Queijo minas frescal", unit: "fatia média", grams: 30, gUnit: "g", kcal: 72, protein_g: 5.2, carbs_g: 1, fat_g: 6 },
  leite: { name: "Leite desnatado", unit: "copo (200 ml)", grams: 200, gUnit: "ml", kcal: 70, protein_g: 6.8, carbs_g: 10, fat_g: 0.2 },
  iogurte: { name: "Iogurte natural desnatado", unit: "pote", grams: 170, gUnit: "g", kcal: 70, protein_g: 7, carbs_g: 10, fat_g: 0.5 },
  whey: { name: "Whey protein", unit: "scoop", grams: 30, gUnit: "g", kcal: 120, protein_g: 24, carbs_g: 3, fat_g: 1.5 },
  banana: { name: "Banana", unit: "unidade média", grams: 70, gUnit: "g", kcal: 70, protein_g: 1, carbs_g: 18, fat_g: 0.1 },
  fruta: { name: "Fruta (maçã, pera, laranja ou mamão)", unit: "unidade/fatia média", grams: 130, gUnit: "g", kcal: 70, protein_g: 0.5, carbs_g: 18, fat_g: 0.2 },
  aveia: { name: "Aveia em flocos", unit: "colher de sopa", grams: 15, gUnit: "g", kcal: 59, protein_g: 2.2, carbs_g: 10, fat_g: 1.3 },
  pastaAmendoim: { name: "Pasta de amendoim", unit: "colher de sopa", grams: 15, gUnit: "g", kcal: 90, protein_g: 4, carbs_g: 3, fat_g: 7.5 },
  tapioca: { name: "Tapioca (goma)", unit: "tapioca média", grams: 60, gUnit: "g", kcal: 140, protein_g: 0, carbs_g: 34, fat_g: 0 },
  arroz: { name: "Arroz branco cozido", unit: "colher de sopa cheia", grams: 25, gUnit: "g", kcal: 32, protein_g: 0.6, carbs_g: 7, fat_g: 0.1 },
  feijao: { name: "Feijão cozido", unit: "concha média", grams: 100, gUnit: "g", kcal: 76, protein_g: 4.8, carbs_g: 13.6, fat_g: 0.5 },
  frango: { name: "Peito de frango grelhado", unit: "filé médio (palma da mão)", grams: 120, gUnit: "g", kcal: 190, protein_g: 38, carbs_g: 0, fat_g: 3 },
  patinho: { name: "Carne moída magra (patinho)", unit: "colher de sopa cheia", grams: 25, gUnit: "g", kcal: 55, protein_g: 9, carbs_g: 0, fat_g: 1.8 },
  peixe: { name: "Peixe grelhado (tilápia)", unit: "filé médio", grams: 120, gUnit: "g", kcal: 155, protein_g: 31, carbs_g: 0, fat_g: 3 },
  atum: { name: "Atum em água", unit: "lata (escorrido)", grams: 120, gUnit: "g", kcal: 130, protein_g: 29, carbs_g: 0, fat_g: 1 },
  batataDoce: { name: "Batata-doce cozida", unit: "unidade média", grams: 150, gUnit: "g", kcal: 115, protein_g: 1, carbs_g: 27.5, fat_g: 0.1 },
  macarrao: { name: "Macarrão cozido", unit: "pegador", grams: 110, gUnit: "g", kcal: 110, protein_g: 3.5, carbs_g: 22, fat_g: 0.6 },
  salada: { name: "Salada de folhas e legumes", unit: "prato de sobremesa", grams: 100, gUnit: "g", kcal: 30, protein_g: 1.5, carbs_g: 6, fat_g: 0.2 },
  legumes: { name: "Legumes cozidos (brócolis, abobrinha, cenoura, vagem)", unit: "xícara", grams: 100, gUnit: "g", kcal: 35, protein_g: 2, carbs_g: 6, fat_g: 0.3 },
  azeite: { name: "Azeite de oliva", unit: "colher de sopa", grams: 8, gUnit: "ml", kcal: 72, protein_g: 0, carbs_g: 0, fat_g: 8 },
  castanhas: { name: "Castanhas / amendoim", unit: "punhado pequeno", grams: 15, gUnit: "g", kcal: 90, protein_g: 2.5, carbs_g: 3, fat_g: 8 },
  mel: { name: "Mel", unit: "colher de sopa", grams: 20, gUnit: "g", kcal: 60, protein_g: 0, carbs_g: 16, fat_g: 0 },
};
type FoodKey = keyof typeof F;
const it = (k: FoodKey, qty: number): PlanItem => {
  const f = F[k];
  const grams = Math.max(5, Math.round((f.grams * qty) / 5) * 5);
  return { name: f.name, qty, unit: f.unit, grams, gUnit: f.gUnit as "g" | "ml", kcal: f.kcal * qty, protein_g: f.protein_g * qty, carbs_g: f.carbs_g * qty, fat_g: f.fat_g * qty };
};

// ---------------------------------------------------------------------------
// Biblioteca de refeições (opções equivalentes dentro de cada tipo)
// ---------------------------------------------------------------------------
type Slot = { title: string; options: PlanOption[] };

const opt = (id: string, label: string, items: PlanItem[], tip?: string): PlanOption => ({ id, label, items, tip });

const ALMOCO = (arroz: number, macarrao: number, tag: string): PlanOption[] => [
  opt(`${tag}-a`, "Arroz, feijão e frango", [it("arroz", arroz), it("feijao", 1), it("frango", 1), it("salada", 1), it("azeite", 1)], "Carboidrato só até o lanche da tarde."),
  opt(`${tag}-b`, "Arroz, feijão e carne moída", [it("arroz", arroz), it("feijao", 1), it("patinho", 4), it("salada", 1), it("azeite", 1)]),
  opt(`${tag}-c`, "Macarrão com frango", [it("macarrao", macarrao), it("frango", 1), it("salada", 1), it("azeite", 1)]),
];

const LANCHE: PlanOption[] = [
  opt("lanche-a", "Pão com ovo e banana", [it("paoIntegral", 2), it("ovo", 1), it("banana", 1)], "Pode trocar o ovo por 1 colher de pasta de amendoim ou 1 fatia de queijo."),
  opt("lanche-b", "Tapioca com ovo + iogurte", [it("tapioca", 1), it("ovo", 1), it("iogurte", 1)]),
  opt("lanche-c", "Iogurte com aveia e banana", [it("iogurte", 1), it("aveia", 2), it("banana", 1)]),
];

export const SLOTS = {
  cafePos: {
    title: "Café da manhã (pós-treino)",
    options: [
      opt("cafepos-a", "Ovos com pão", [it("ovo", 3), it("paoFrances", 1), it("fruta", 1)], "Treinou em jejum: coma assim que chegar. Café com leite pode."),
      opt("cafepos-b", "Pão integral, ovos e queijo", [it("ovo", 3), it("paoIntegral", 2), it("queijoMinas", 1), it("fruta", 1)]),
      opt("cafepos-c", "Vitamina rápida", [it("leite", 1), it("whey", 1), it("banana", 1), it("aveia", 2), it("pastaAmendoim", 1)], "A mais rápida para depois do treino. Bata tudo no liquidificador."),
    ],
  },
  cafe: {
    title: "Café da manhã",
    options: [
      opt("cafe-a", "Ovos com pão", [it("ovo", 3), it("paoFrances", 1), it("fruta", 1)]),
      opt("cafe-b", "Pão integral, ovos e queijo", [it("ovo", 3), it("paoIntegral", 2), it("queijoMinas", 1), it("fruta", 1)]),
      opt("cafe-c", "Vitamina rápida", [it("leite", 1), it("whey", 1), it("banana", 1), it("aveia", 2), it("pastaAmendoim", 1)], "Bata tudo no liquidificador."),
    ],
  },
  almoco: { title: "Almoço", options: ALMOCO(5, 2, "almoco") },
  almocoPos: { title: "Almoço (pós-musculação)", options: ALMOCO(6, 2.5, "almocopos") },
  lanche: { title: "Lanche da tarde", options: LANCHE },
  pos: {
    title: "Pós-treino",
    options: [
      opt("pos-a", "Whey com fruta", [it("whey", 1), it("banana", 1)], "Sem whey: 1 copo de leite + 2 ovos."),
      opt("pos-b", "Leite com whey", [it("leite", 1), it("whey", 1)]),
    ],
  },
  jantar: {
    title: "Jantar (sem carboidrato)",
    options: [
      opt("jantar-a", "Peixe com legumes", [it("peixe", 1), it("salada", 1), it("legumes", 1), it("azeite", 1)], "4 semanas sem carboidrato à noite: nada de arroz, pão, batata ou macarrão."),
      opt("jantar-b", "Frango com salada", [it("frango", 1), it("salada", 1), it("legumes", 1), it("azeite", 1)]),
      opt("jantar-c", "Omelete com salada", [it("ovo", 3), it("queijoMinas", 1), it("salada", 1), it("azeite", 0.5)], "Para dias sem tempo de cozinhar."),
      opt("jantar-d", "Carne moída com legumes", [it("patinho", 4), it("legumes", 1), it("salada", 1), it("azeite", 0.5)]),
    ],
  },
  ceia: {
    title: "Ceia (sem carboidrato)",
    options: [
      opt("ceia-a", "Ovos cozidos", [it("ovo", 2)]),
      opt("ceia-b", "Iogurte natural com castanhas", [it("iogurte", 1), it("castanhas", 1)]),
      opt("ceia-c", "Atum", [it("atum", 1)], "Pode temperar com azeite, limão e cebola."),
    ],
  },
  jantarMant: {
    title: "Jantar",
    options: [
      opt("jantarm-a", "Peixe com batata-doce e feijão", [it("peixe", 1), it("batataDoce", 1), it("feijao", 1), it("salada", 1), it("azeite", 1)]),
      opt("jantarm-b", "Arroz, feijão e frango", [it("arroz", 5), it("feijao", 1), it("frango", 1), it("salada", 1), it("azeite", 1)]),
      opt("jantarm-c", "Omelete com pão e salada", [it("ovo", 3), it("queijoMinas", 1), it("paoFrances", 1), it("salada", 1), it("azeite", 0.5)], "Para dias sem tempo de cozinhar."),
    ],
  },
  almocoMant: {
    title: "Almoço",
    options: ALMOCO(6, 2.5, "almocom").map((o) => ({ ...o, items: [...o.items, it("fruta", 1)] })),
  },
  almocoPosMant: {
    title: "Almoço (pós-musculação)",
    options: ALMOCO(7, 3, "almocoposm").map((o) => ({ ...o, items: [...o.items, it("fruta", 1)] })),
  },
  ceiaMant: {
    title: "Ceia",
    options: [
      opt("ceiam-a", "Iogurte com aveia", [it("iogurte", 1), it("aveia", 2)]),
      opt("ceiam-b", "Leite com castanhas", [it("leite", 1), it("castanhas", 1)]),
      opt("ceiam-c", "Atum com pão", [it("atum", 1), it("paoIntegral", 1)]),
    ],
  },
  posNoite: {
    title: "Pós-treino (noite, sem carboidrato)",
    options: [
      opt("posnoite-a", "Whey com leite", [it("leite", 1), it("whey", 1)]),
      opt("posnoite-b", "Whey com água", [it("whey", 1)], "Sem whey: 2 ovos cozidos."),
    ],
  },
} satisfies Record<string, Slot>;

export type SlotKey = keyof typeof SLOTS;

// ---------------------------------------------------------------------------
// Semana: cada dia com a ordem das refeições encaixada nos treinos
// ---------------------------------------------------------------------------
export type DayMeal = {
  slot: SlotKey;
  /** Quando comer, em relação aos treinos do dia. */
  when: string;
  /** Aparece só quando há treino à noite (dias com noite opcional). */
  nightOnly?: boolean;
  /** Some quando há treino à noite. */
  noNight?: boolean;
  /** Texto alternativo de "when" quando há treino à noite. */
  whenNight?: string;
};

export type DayPlan = {
  id: string;
  weekday: number; // 0 = domingo
  label: string;
  trainings: string[];
  intensity: "alta" | "média" | "leve";
  nightOptional?: boolean;
  /** Fim de semana: medidas caseiras, mais flexível. */
  weekend?: boolean;
  note?: string;
  meals: DayMeal[];
};

const DIA_LUTA_MANHA = (id: string, weekday: number, label: string): DayPlan => ({
  id,
  weekday,
  label,
  trainings: ["Jiu-jitsu de manhã", "Jiu-jitsu à noite (às vezes)"],
  intensity: "média",
  nightOptional: true,
  meals: [
    { slot: "cafePos", when: "Logo depois do jiu-jitsu das 7h (treino em jejum; esse café é o seu pós-treino)" },
    { slot: "almoco", when: "Almoço normal" },
    { slot: "lanche", when: "Meio da tarde", whenNight: "1–2 h antes do treino da noite (pré-treino)" },
    { slot: "posNoite", when: "Logo depois do treino da noite", nightOnly: true },
    { slot: "jantar", when: "Jantar", whenNight: "Depois do pós-treino, quando chegar em casa" },
    { slot: "ceia", when: "Antes de dormir, se tiver fome", noNight: true },
  ],
});

const DIA_DUPLO = (id: string, weekday: number, label: string, treino: string): DayPlan => ({
  id,
  weekday,
  label,
  trainings: ["Muay Thai + Jiu-jitsu de manhã", `Musculação ao meio-dia (${treino})`],
  intensity: "alta",
  note: "Dia mais pesado da semana: o almoço vem com mais carboidrato para recuperar.",
  meals: [
    { slot: "cafePos", when: "Logo depois da luta das 7h (treino em jejum) — também abastece a musculação do meio-dia" },
    { slot: "almocoPos", when: "Depois da musculação (é o seu pós-treino)" },
    { slot: "lanche", when: "Meio da tarde" },
    { slot: "jantar", when: "Jantar" },
    { slot: "ceia", when: "Antes de dormir, se tiver fome" },
  ],
});

export const WEEK_PLAN: DayPlan[] = [
  DIA_LUTA_MANHA("seg", 1, "Segunda"),
  DIA_DUPLO("ter", 2, "Terça", "A · Agachamento"),
  DIA_LUTA_MANHA("qua", 3, "Quarta"),
  DIA_DUPLO("qui", 4, "Quinta", "B · Supino"),
  {
    id: "sex",
    weekday: 5,
    label: "Sexta",
    trainings: ["Musculação à noite (C · Terra)", "Cardio leve (opcional)"],
    intensity: "média",
    note: "Cardio leve: 30–40 min de caminhada rápida ou bike, de manhã ou antes da musculação. Não precisa comer a mais.",
    meals: [
      { slot: "cafe", when: "Café da manhã" },
      { slot: "almoco", when: "Almoço" },
      { slot: "lanche", when: "1–2 h antes da musculação (pré-treino)" },
      { slot: "posNoite", when: "Logo depois da musculação da noite" },
      { slot: "jantar", when: "Jantar, quando chegar em casa" },
    ],
  },
  {
    id: "sab",
    weekend: true,
    weekday: 6,
    label: "Sábado",
    trainings: ["Musculação (D · Desenvolvimento)", "Cardio leve (opcional)"],
    intensity: "média",
    note: "Encaixe o lanche 1–2 h antes da musculação e o pós-treino logo depois, no horário que treinar. Cardio leve de 30–40 min.",
    meals: [
      { slot: "cafe", when: "Café da manhã" },
      { slot: "almoco", when: "Almoço" },
      { slot: "lanche", when: "1–2 h antes da musculação" },
      { slot: "pos", when: "Logo depois da musculação" },
      { slot: "jantar", when: "Jantar" },
    ],
  },
  {
    id: "dom",
    weekend: true,
    weekday: 0,
    label: "Domingo",
    trainings: ["Cardio leve (30–40 min)"],
    intensity: "leve",
    note: "Dia de recuperação: 4–5 refeições, sem pré nem pós-treino. Boa hora para a refeição livre da semana (no lugar do almoço ou jantar).",
    meals: [
      { slot: "cafe", when: "Café da manhã" },
      { slot: "almoco", when: "Almoço" },
      { slot: "lanche", when: "Meio da tarde" },
      { slot: "jantar", when: "Jantar" },
      { slot: "ceia", when: "Antes de dormir, se tiver fome" },
    ],
  },
];

export function dayPlanFor(weekday: number): DayPlan {
  return WEEK_PLAN.find((d) => d.weekday === weekday) ?? WEEK_PLAN[0];
}

/**
 * Fases do plano de peso:
 * - "secagem": acima da faixa de rotina ou preparando competição — sem carboidrato à noite.
 * - "manutencao": dentro da faixa de rotina (63–64 kg) — carboidrato volta à noite.
 */
export type PlanMode = "secagem" | "manutencao";

const MAINTENANCE_SWAP: Partial<Record<SlotKey, SlotKey>> = { jantar: "jantarMant", ceia: "ceiaMant", posNoite: "pos", almoco: "almocoMant", almocoPos: "almocoPosMant" };

/** Refeições do dia, considerando treino à noite (quando opcional) e a fase do plano. */
export function mealsOfDay(day: DayPlan, night: boolean, mode: PlanMode = "secagem"): (DayMeal & { whenShown: string })[] {
  return day.meals
    .filter((m) => (night ? !m.noNight : !m.nightOnly))
    .map((m) => ({ ...m, slot: mode === "manutencao" ? MAINTENANCE_SWAP[m.slot] ?? m.slot : m.slot, whenShown: night && m.whenNight ? m.whenNight : m.when }));
}

/** Faixa estimada do dia (menor e maior opção de cada refeição). */
export function dayRange(day: DayPlan, night = false, mode: PlanMode = "secagem") {
  const meals = mealsOfDay(day, night, mode);
  const totals = meals.map((m) => SLOTS[m.slot].options.map((o) => sumItems(o.items)));
  const pick = (fn: (...n: number[]) => number, k: "kcal" | "protein_g") => totals.reduce((s, opts) => s + fn(...opts.map((o) => o[k])), 0);
  return {
    kcal: [pick(Math.min, "kcal"), pick(Math.max, "kcal")] as [number, number],
    protein: [pick(Math.min, "protein_g"), pick(Math.max, "protein_g")] as [number, number],
  };
}

/** Média semanal estimada (ponto médio de cada dia, sem treinos noturnos opcionais). */
export function weeklyAverageKcal(mode: PlanMode = "secagem"): number {
  const mids = WEEK_PLAN.map((d) => {
    const r = dayRange(d, false, mode);
    return (r.kcal[0] + r.kcal[1]) / 2;
  });
  return mids.reduce((a, b) => a + b, 0) / mids.length;
}

/**
 * Plano B (escolhido em 15/12/2026): sair de 65,5 kg / 21,3% (Omron, manhã em jejum)
 * para ~62 kg com ~15% de gordura. Secagem até 62 kg em ~8 semanas (~0,45 kg/semana),
 * depois manutenção até março. Pluma IBJJF sem corte de peso na competição.
 */
export const PLAN_B = {
  title: "Plano B · ~62 kg com ~15% de gordura",
  baselineDate: "2026-12-15",
  baselineWeightKg: 65.5,
  baselineBodyFatPct: 21.3,
  baselineMethod: "Bioimpedância Omron (manhã, jejum, após urinar)",
  weightTargetKg: 62,
  weightDueDate: "2027-02-09",
  bodyFatTargetPct: 15,
  bodyFatDueDate: "2027-03-15",
} as const;

/** Faixa de peso de rotina e alvo de competição (peso corporal ao acordar). */
export const ROUTINE_RANGE_KG: [number, number] = [63, 64];
export const COMPETITION_TARGET_KG = 62;

/** Fase recomendada pelo peso médio atual; competição ativa força a secagem. */
export function recommendedMode(currentKg: number | null, competitionActive: boolean): PlanMode {
  if (competitionActive) return "secagem";
  if (currentKg !== null && currentKg > ROUTINE_RANGE_KG[1] + 0.2) return "secagem";
  return "manutencao";
}

export function sumItems(items: PlanItem[]) {
  return items.reduce(
    (a, i) => ({ kcal: a.kcal + i.kcal, protein_g: a.protein_g + i.protein_g, carbs_g: a.carbs_g + i.carbs_g, fat_g: a.fat_g + i.fat_g }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

export const PLAN_TARGET_KCAL = 1750;
/** Ritmo-alvo de perda (kg por semana). */
export const PLAN_RATE_KG_WEEK = 0.5;
export const PLAN_TARGET_WEIGHT_KG = 63.5;

export const PLAN_GUIDELINES = [
  "Plano B (até março): de 65,5 kg / 21,3% para ~62 kg com ~15% de gordura. Secagem até 62 kg (~9 fev), depois manutenção. Já fica no peso do Pluma (64,00 kg COM kimono) sem corte na competição.",
  "Gordura: meça na Omron a cada 2 semanas (manhã, jejum, após urinar; média de 3 dias). Esperado: ~21 → 20 → 19 → 18 → … ~15–16% em fevereiro.",
  "Secagem (acima de 64 kg ou preparando competição): jantar, ceia e pós-treino da noite SEM carboidrato; ~1.750 kcal; ~0,5 kg/semana.",
  "Manutenção (dentro de 63–64 kg): carboidrato volta à noite e as calorias sobem. Foco em subir cargas e ganhar músculo sem ganhar gordura.",
  "Saiu da faixa por 2 semanas (média acima de 64,2 kg)? O app volta para a secagem até entrar de novo.",
  "Gramaturas de segunda a sexta: pese os alimentos já prontos. No fim de semana, medidas caseiras — proteína em todas as refeições.",
  "Luta às 7h em jejum: só água antes; café logo depois. Se sentir fraqueza, leve 1 banana ou café com mel.",
  "Cardio de sexta a domingo: leve (caminhada rápida ou bike, 30–40 min). Refeição livre: 1 por semana (domingo); nunca nas 2 semanas antes do campeonato.",
  "Sinais de exagero na secagem: força caindo, sem gás no rola, tontura ou sono ruim por vários dias → volte 1 porção de carboidrato no almoço ou lanche.",
];

/** Protocolo da semana da competição (sem desidratação — a pesagem IBJJF é minutos antes da luta). */
export const PLAN_FIGHT_WEEK = [
  "Modo competição: a descida de ~63,5 para ~62 kg leva ~3–4 semanas. Ative com antecedência.",
  "7 dias antes: peso médio perto de 62,5 kg. Siga o cardápio normal e diminua o volume de treino.",
  "3 dias antes: menos sal, sem embutidos e salgadinhos; menos fibra volumosa (feijão, aveia, salada crua grande). Prefira arroz, batata, frango, peixe e ovos.",
  "Água: beba normalmente até o dia (cerca de 2–3 L). Não corte água — não dá tempo de reidratar antes da luta.",
  "Véspera: refeições menores e conhecidas; nada de comida nova ou muito gordurosa.",
  "Dia: café leve 2–3 h antes (pão com mel, banana, ovos). Pese o kimono em casa antes de sair.",
  "Depois de pesar: água aos poucos e algo leve (banana, mel ou bolacha de água e sal) entre as lutas.",
];


export const PLAN_SOURCES = [
  { label: "ISSN — Protein and exercise (2017)", url: "https://pubmed.ncbi.nlm.nih.gov/28642676/" },
  { label: "ISSN — Diets and body composition (2017)", url: "https://pubmed.ncbi.nlm.nih.gov/28630601/" },
  { label: "Revisão de consensos sobre composição corporal em atletas (2025)", url: "https://eprints.leedsbeckett.ac.uk/id/eprint/12325/1/DietaryRecommendationsForBodyMassAndCompositionManipulationInMaleAndFemaleAthletesAScopingReviewPV-BACKHOUSE.pdf" },
  { label: "Nutrition, supplementation and weight reduction in combat sports (2021)", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8334642/" },
  { label: "Tabela TACO — ovo cozido", url: "https://www.tabelatacoonline.com.br/tabela-nutricional/ibge/ovo-de-galinha-cozidoa" },
  { label: "IBJJF — tabela de pesos com kimono (adulto)", url: "https://ibjjf.com/rails/active_storage/blobs/eyJfcmFpbHMiOnsibWVzc2FnZSI6IkJBaHBBc2NXIiwiZXhwIjpudWxsLCJwdXIiOiJibG9iX2lkIn19--0eca45ba983edabee9f66bd570011d185197dcee/tabela-gi-kg-opens.pdf" },
];
