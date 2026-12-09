/**
* Cardápio de 8 semanas por dia da semana (média ~2.200 kcal) — lutador rumo à categoria Pluma IBJJF (64 kg com kimono)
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
export type PlanItem = { name: string; qty: number; unit: string; kcal: number; protein_g: number; carbs_g: number; fat_g: number };
export type PlanOption = { id: string; label: string; items: PlanItem[]; tip?: string };

// Porções caseiras de referência (valores por porção)
const F = {
  ovo: { name: "Ovo inteiro (cozido ou mexido)", unit: "unidade", kcal: 75, protein_g: 6.3, carbs_g: 0.6, fat_g: 5.3 },
  paoFrances: { name: "Pão francês", unit: "unidade", kcal: 150, protein_g: 4, carbs_g: 29, fat_g: 1.5 },
  paoIntegral: { name: "Pão de forma integral", unit: "fatia", kcal: 63, protein_g: 2.4, carbs_g: 12, fat_g: 1 },
  queijoMinas: { name: "Queijo minas frescal", unit: "fatia média", kcal: 72, protein_g: 5.2, carbs_g: 1, fat_g: 6 },
  leite: { name: "Leite desnatado", unit: "copo (200 ml)", kcal: 70, protein_g: 6.8, carbs_g: 10, fat_g: 0.2 },
  iogurte: { name: "Iogurte natural desnatado", unit: "pote", kcal: 70, protein_g: 7, carbs_g: 10, fat_g: 0.5 },
  whey: { name: "Whey protein", unit: "scoop", kcal: 120, protein_g: 24, carbs_g: 3, fat_g: 1.5 },
  banana: { name: "Banana", unit: "unidade média", kcal: 70, protein_g: 1, carbs_g: 18, fat_g: 0.1 },
  fruta: { name: "Fruta (maçã, pera, laranja ou mamão)", unit: "unidade/fatia média", kcal: 70, protein_g: 0.5, carbs_g: 18, fat_g: 0.2 },
  aveia: { name: "Aveia em flocos", unit: "colher de sopa", kcal: 59, protein_g: 2.2, carbs_g: 10, fat_g: 1.3 },
  pastaAmendoim: { name: "Pasta de amendoim", unit: "colher de sopa", kcal: 90, protein_g: 4, carbs_g: 3, fat_g: 7.5 },
  tapioca: { name: "Tapioca (goma)", unit: "tapioca média", kcal: 140, protein_g: 0, carbs_g: 34, fat_g: 0 },
  arroz: { name: "Arroz branco cozido", unit: "colher de sopa cheia", kcal: 32, protein_g: 0.6, carbs_g: 7, fat_g: 0.1 },
  feijao: { name: "Feijão cozido", unit: "concha média", kcal: 76, protein_g: 4.8, carbs_g: 13.6, fat_g: 0.5 },
  frango: { name: "Peito de frango grelhado", unit: "filé médio (palma da mão)", kcal: 190, protein_g: 38, carbs_g: 0, fat_g: 3 },
  patinho: { name: "Carne moída magra (patinho)", unit: "colher de sopa cheia", kcal: 55, protein_g: 9, carbs_g: 0, fat_g: 1.8 },
  peixe: { name: "Peixe grelhado (tilápia)", unit: "filé médio", kcal: 155, protein_g: 31, carbs_g: 0, fat_g: 3 },
  atum: { name: "Atum em água", unit: "lata (escorrido)", kcal: 130, protein_g: 29, carbs_g: 0, fat_g: 1 },
  batataDoce: { name: "Batata-doce cozida", unit: "unidade média", kcal: 115, protein_g: 1, carbs_g: 27.5, fat_g: 0.1 },
  macarrao: { name: "Macarrão cozido", unit: "pegador", kcal: 110, protein_g: 3.5, carbs_g: 22, fat_g: 0.6 },
  salada: { name: "Salada de folhas e legumes", unit: "prato de sobremesa", kcal: 30, protein_g: 1.5, carbs_g: 6, fat_g: 0.2 },
  azeite: { name: "Azeite de oliva", unit: "colher de sopa", kcal: 72, protein_g: 0, carbs_g: 0, fat_g: 8 },
  castanhas: { name: "Castanhas / amendoim", unit: "punhado pequeno", kcal: 90, protein_g: 2.5, carbs_g: 3, fat_g: 8 },
  mel: { name: "Mel", unit: "colher de sopa", kcal: 60, protein_g: 0, carbs_g: 16, fat_g: 0 },
};
type FoodKey = keyof typeof F;
const it = (k: FoodKey, qty: number): PlanItem => {
  const f = F[k];
  return { name: f.name, qty, unit: f.unit, kcal: f.kcal * qty, protein_g: f.protein_g * qty, carbs_g: f.carbs_g * qty, fat_g: f.fat_g * qty };
};

// ---------------------------------------------------------------------------
// Biblioteca de refeições (opções equivalentes dentro de cada tipo)
// ---------------------------------------------------------------------------
type Slot = { title: string; options: PlanOption[] };

const opt = (id: string, label: string, items: PlanItem[], tip?: string): PlanOption => ({ id, label, items, tip });

const ALMOCO = (arroz: number, macarrao: number, tag: string): PlanOption[] => [
  opt(`${tag}-a`, "Arroz, feijão e frango", [it("arroz", arroz), it("feijao", 1), it("frango", 1), it("salada", 1), it("azeite", 1)]),
  opt(`${tag}-b`, "Arroz, feijão e carne moída", [it("arroz", arroz), it("feijao", 1), it("patinho", 4), it("salada", 1), it("azeite", 1)]),
  opt(`${tag}-c`, "Macarrão com frango", [it("macarrao", macarrao), it("frango", 1), it("salada", 1), it("azeite", 1)]),
];

const LANCHE: PlanOption[] = [
  opt("lanche-a", "Pão com ovo e banana", [it("paoIntegral", 2), it("ovo", 1), it("banana", 1)], "Pode trocar o ovo por 1 colher de pasta de amendoim ou 1 fatia de queijo."),
  opt("lanche-b", "Tapioca com ovo + iogurte", [it("tapioca", 1), it("ovo", 1), it("iogurte", 1)]),
  opt("lanche-c", "Iogurte com aveia e mel", [it("iogurte", 1), it("aveia", 2), it("mel", 1), it("banana", 1)]),
];

export const SLOTS = {
  cafePos: {
    title: "Café da manhã (pós-treino)",
    options: [
      opt("cafepos-a", "Ovos com pão", [it("ovo", 3), it("paoFrances", 2), it("queijoMinas", 1), it("fruta", 1)], "Treinou em jejum: coma assim que chegar. Café com leite pode."),
      opt("cafepos-b", "Pão integral, ovos e queijo", [it("ovo", 3), it("paoIntegral", 3), it("queijoMinas", 1), it("banana", 1), it("leite", 1)]),
      opt("cafepos-c", "Vitamina rápida", [it("leite", 1), it("whey", 1), it("banana", 2), it("aveia", 3), it("pastaAmendoim", 1)], "A mais rápida para depois do treino. Bata tudo no liquidificador."),
    ],
  },
  cafe: {
    title: "Café da manhã",
    options: [
      opt("cafe-a", "Ovos com pão", [it("ovo", 3), it("paoFrances", 1), it("queijoMinas", 1), it("fruta", 1)]),
      opt("cafe-b", "Pão integral e ovos", [it("ovo", 3), it("paoIntegral", 2), it("banana", 1), it("leite", 1)]),
      opt("cafe-c", "Vitamina rápida", [it("leite", 1), it("whey", 1), it("banana", 1), it("aveia", 3), it("pastaAmendoim", 1)], "Bata tudo no liquidificador."),
    ],
  },
  almoco: { title: "Almoço", options: ALMOCO(4, 2, "almoco") },
  almocoPos: { title: "Almoço (pós-musculação)", options: ALMOCO(7, 3, "almocopos") },
  lanche: { title: "Lanche da tarde", options: LANCHE },
  pos: {
    title: "Pós-treino",
    options: [
      opt("pos-a", "Whey com fruta", [it("whey", 1), it("banana", 1)], "Sem whey: 1 copo de leite + 2 ovos."),
      opt("pos-b", "Leite com whey", [it("leite", 1), it("whey", 1)]),
    ],
  },
  jantar: {
    title: "Jantar",
    options: [
      opt("jantar-a", "Peixe com batata-doce", [it("peixe", 1), it("batataDoce", 1), it("feijao", 1), it("salada", 1), it("azeite", 1)]),
      opt("jantar-b", "Arroz, feijão e frango", [it("arroz", 4), it("feijao", 1), it("frango", 1), it("salada", 1), it("azeite", 1)]),
      opt("jantar-c", "Omelete reforçada", [it("ovo", 3), it("queijoMinas", 1), it("paoFrances", 1), it("salada", 1)], "Para dias sem tempo de cozinhar."),
    ],
  },
  ceia: {
    title: "Ceia",
    options: [
      opt("ceia-a", "Iogurte com aveia", [it("iogurte", 1), it("aveia", 2)]),
      opt("ceia-b", "Leite com castanhas", [it("leite", 1), it("castanhas", 1)]),
      opt("ceia-c", "Atum com pão", [it("atum", 1), it("paoIntegral", 1)]),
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
    { slot: "pos", when: "Logo depois do treino da noite", nightOnly: true },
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
      { slot: "pos", when: "Logo depois da musculação" },
      { slot: "jantar", when: "Jantar, quando chegar em casa" },
      { slot: "ceia", when: "Antes de dormir, se tiver fome" },
    ],
  },
  {
    id: "sab",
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
      { slot: "ceia", when: "Antes de dormir, se tiver fome" },
    ],
  },
  {
    id: "dom",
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

/** Refeições do dia, considerando treino à noite (quando opcional). */
export function mealsOfDay(day: DayPlan, night: boolean): (DayMeal & { whenShown: string })[] {
  return day.meals
    .filter((m) => (night ? !m.noNight : !m.nightOnly))
    .map((m) => ({ ...m, whenShown: night && m.whenNight ? m.whenNight : m.when }));
}

/** Faixa estimada do dia (menor e maior opção de cada refeição). */
export function dayRange(day: DayPlan, night = false) {
  const meals = mealsOfDay(day, night);
  const totals = meals.map((m) => SLOTS[m.slot].options.map((o) => sumItems(o.items)));
  const pick = (fn: (...n: number[]) => number, k: "kcal" | "protein_g") => totals.reduce((s, opts) => s + fn(...opts.map((o) => o[k])), 0);
  return {
    kcal: [pick(Math.min, "kcal"), pick(Math.max, "kcal")] as [number, number],
    protein: [pick(Math.min, "protein_g"), pick(Math.max, "protein_g")] as [number, number],
  };
}

/** Média semanal estimada (ponto médio de cada dia, sem treinos noturnos opcionais). */
export function weeklyAverageKcal(): number {
  const mids = WEEK_PLAN.map((d) => {
    const r = dayRange(d);
    return (r.kcal[0] + r.kcal[1]) / 2;
  });
  return mids.reduce((a, b) => a + b, 0) / mids.length;
}

export function sumItems(items: PlanItem[]) {
  return items.reduce(
    (a, i) => ({ kcal: a.kcal + i.kcal, protein_g: a.protein_g + i.protein_g, carbs_g: a.carbs_g + i.carbs_g, fat_g: a.fat_g + i.fat_g }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

export const PLAN_TARGET_KCAL = 2200;

export const PLAN_GUIDELINES = [
  "Média da semana ≈ 2.200 kcal: mais comida nos dias pesados (terça e quinta), menos no domingo. Proteína alta em todas as refeições.",
  "Objetivo: categoria Pluma IBJJF (até 64,00 kg COM kimono). O kimono pesa ~1,5–2,3 kg → peso corporal na pesagem ≈ 62 kg; peso de rotina ~63 kg, forte.",
  "Perder devagar (≈ 0,25–0,5 kg/semana na média de 7 dias) para não perder força. Pesagem é minutos antes da luta: nada de desidratação.",
  "Luta às 7h em jejum: não precisa de pré-treino. Água antes e um café reforçado logo depois. Se sentir fraqueza no treino, leve 1 banana ou um café com 1 colher de mel no caminho.",
  "Treinou à noite na segunda ou quarta? Ative “Treino à noite”: o lanche vira pré-treino, entra o pós-treino e a ceia sai — o total do dia fica parecido.",
  "Cardio de sexta a domingo: leve (caminhada rápida ou bike, 30–40 min). Não precisa comer a mais.",
  "Refeição livre: 1 por semana (de preferência domingo), no lugar do almoço ou jantar. Nunca nas 2 semanas antes do campeonato.",
  "A cada 2 semanas: peso caindo > 0,7 kg/semana ou força caindo → +1 porção de carboidrato por dia. Parado por 3 semanas → −1 porção.",
];

export const PLAN_SOURCES = [
  { label: "ISSN — Protein and exercise (2017)", url: "https://pubmed.ncbi.nlm.nih.gov/28642676/" },
  { label: "ISSN — Diets and body composition (2017)", url: "https://pubmed.ncbi.nlm.nih.gov/28630601/" },
  { label: "Revisão de consensos sobre composição corporal em atletas (2025)", url: "https://eprints.leedsbeckett.ac.uk/id/eprint/12325/1/DietaryRecommendationsForBodyMassAndCompositionManipulationInMaleAndFemaleAthletesAScopingReviewPV-BACKHOUSE.pdf" },
  { label: "Nutrition, supplementation and weight reduction in combat sports (2021)", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8334642/" },
  { label: "Tabela TACO — ovo cozido", url: "https://www.tabelatacoonline.com.br/tabela-nutricional/ibge/ovo-de-galinha-cozidoa" },
  { label: "IBJJF — tabela de pesos com kimono (adulto)", url: "https://ibjjf.com/rails/active_storage/blobs/eyJfcmFpbHMiOnsibWVzc2FnZSI6IkJBaHBBc2NXIiwiZXhwIjpudWxsLCJwdXIiOiJibG9iX2lkIn19--0eca45ba983edabee9f66bd570011d185197dcee/tabela-gi-kg-opens.pdf" },
];
