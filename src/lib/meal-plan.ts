/**
* Cardápio de 8 semanas (~2.200 kcal em dia de treino) — lutador rumo à categoria Pluma IBJJF (64 kg com kimono)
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
export type PlanMeal = { key: string; meal: string; title: string; when: string; options: PlanOption[]; trainingOnly?: boolean };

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

export const MEAL_PLAN: PlanMeal[] = [
  {
    key: "breakfast",
    meal: "breakfast",
    title: "Café da manhã",
    when: "Ao acordar",
    options: [
      { id: "cafe-a", label: "Ovos com pão", items: [it("ovo", 3), it("paoFrances", 1), it("queijoMinas", 1), it("fruta", 1)], tip: "Café preto ou com pouco açúcar à vontade." },
      { id: "cafe-b", label: "Pão integral e ovos", items: [it("ovo", 3), it("paoIntegral", 2), it("banana", 1), it("leite", 1)] },
      { id: "cafe-c", label: "Vitamina rápida", items: [it("leite", 1), it("whey", 1), it("banana", 1), it("aveia", 3), it("pastaAmendoim", 1)], tip: "Bata tudo no liquidificador." },
    ],
  },
  {
    key: "lunch",
    meal: "lunch",
    title: "Almoço",
    when: "Prato montado: metade salada, 1/4 proteína, 1/4 carboidrato",
    options: [
      { id: "almoco-a", label: "Arroz, feijão e frango", items: [it("arroz", 4), it("feijao", 1), it("frango", 1), it("salada", 1), it("azeite", 1)] },
      { id: "almoco-b", label: "Arroz, feijão e carne moída", items: [it("arroz", 4), it("feijao", 1), it("patinho", 4), it("salada", 1), it("azeite", 1)] },
      { id: "almoco-c", label: "Macarrão com frango", items: [it("macarrao", 2), it("frango", 1), it("salada", 1), it("azeite", 1)] },
    ],
  },
  {
    key: "pre",
    meal: "snack",
    title: "Lanche pré-treino",
    when: "1 a 2 h antes da luta/musculação — prioridade é carboidrato",
    options: [
      { id: "pre-a", label: "Pão com pasta de amendoim", items: [it("paoIntegral", 2), it("pastaAmendoim", 1), it("banana", 1)] },
      { id: "pre-b", label: "Tapioca com ovo + iogurte", items: [it("tapioca", 1), it("ovo", 1), it("iogurte", 1)] },
      { id: "pre-c", label: "Iogurte com aveia e mel", items: [it("iogurte", 1), it("aveia", 2), it("mel", 1), it("banana", 1)] },
    ],
  },
  {
    key: "post",
    meal: "Pós-treino",
    title: "Pós-treino",
    when: "Logo após o último treino do dia (só em dia de treino)",
    trainingOnly: true,
    options: [
      { id: "pos-a", label: "Whey com fruta", items: [it("whey", 1), it("banana", 1)], tip: "Sem whey: 1 copo de leite + 2 ovos." },
      { id: "pos-b", label: "Leite com whey", items: [it("leite", 1), it("whey", 1)] },
    ],
  },
  {
    key: "dinner",
    meal: "dinner",
    title: "Jantar",
    when: "Mesmo modelo de prato do almoço",
    options: [
      { id: "jantar-a", label: "Peixe com batata-doce", items: [it("peixe", 1), it("batataDoce", 1), it("feijao", 1), it("salada", 1), it("azeite", 1)] },
      { id: "jantar-b", label: "Arroz, feijão e frango", items: [it("arroz", 4), it("feijao", 1), it("frango", 1), it("salada", 1), it("azeite", 1)] },
      { id: "jantar-c", label: "Omelete reforçada", items: [it("ovo", 3), it("queijoMinas", 1), it("paoFrances", 1), it("salada", 1)], tip: "Para dias sem tempo de cozinhar." },
    ],
  },
  {
    key: "supper",
    meal: "supper",
    title: "Ceia",
    when: "Antes de dormir, se tiver fome",
    options: [
      { id: "ceia-a", label: "Iogurte com aveia", items: [it("iogurte", 1), it("aveia", 2)] },
      { id: "ceia-b", label: "Leite com castanhas", items: [it("leite", 1), it("castanhas", 1)] },
      { id: "ceia-c", label: "Atum com pão", items: [it("atum", 1), it("paoIntegral", 1)] },
    ],
  },
];

export function sumItems(items: PlanItem[]) {
  return items.reduce(
    (a, i) => ({ kcal: a.kcal + i.kcal, protein_g: a.protein_g + i.protein_g, carbs_g: a.carbs_g + i.carbs_g, fat_g: a.fat_g + i.fat_g }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

/** Faixa diária estimada (menor e maior opção de cada refeição). */
export function dailyRange(trainingDay: boolean) {
  const meals = MEAL_PLAN.filter((m) => trainingDay || !m.trainingOnly);
  const totals = meals.map((m) => m.options.map((o) => sumItems(o.items)));
  const pick = (fn: (a: number, b: number) => number, k: "kcal" | "protein_g") => totals.reduce((s, opts) => s + opts.map((o) => o[k]).reduce((x, y) => fn(x, y)), 0);
  return {
    kcal: [pick(Math.min, "kcal"), pick(Math.max, "kcal")] as [number, number],
    protein: [pick(Math.min, "protein_g"), pick(Math.max, "protein_g")] as [number, number],
  };
}

export const PLAN_TARGET_KCAL = 2200;

export const PLAN_GUIDELINES = [
  "Meta: ~2.200 kcal em dia de treino (≈ 2.000 em dia de descanso, sem o pós-treino). Proteína alta em todas as refeições.",
  "Objetivo: categoria Pluma IBJJF (até 64,00 kg COM kimono). O kimono pesa ~1,5–2,3 kg → peso corporal na pesagem ≈ 62 kg.",
  "Peso de rotina: ~63 kg, forte. Perder devagar (≈ 0,25–0,5 kg/semana na média de 7 dias) para não perder força.",
  "A pesagem é poucos minutos antes da luta: não dá para desidratar e recuperar. Chegue a ~62,5 kg uma semana antes; na última semana só reduza sal e volume de comida.",
  "Carboidrato concentrado antes e depois dos treinos. Troque opções à vontade dentro da mesma refeição.",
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
