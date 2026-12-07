import type { SupabaseClient } from "@supabase/supabase-js";
import type { Exercise } from "./types";

/**
 * Rotina "Força Básica para Lutadores" — Upper/Lower 4x por semana com exercícios
 * clássicos (estilo preparação de futebol americano), PSE máximo 8 (o 10 fica no tatame),
 * cadência controlada, carregada e core.
 * Para "Prancha" e "Farmer's walk", as repetições representam segundos e metros.
 */
export type RoutineItem = {
  name: string;
  group: string;
  equipment: string;
  sets: number;
  repMin: number;
  repMax: number;
  rest: number;
  notes: string;
};

export type RoutineDay = { name: string; weekday: number; notes: string; items: RoutineItem[] };

export const BLOCK_NOTES =
  "Bloco de 6 semanas — S1–2: cargas confortáveis, PSE 7, técnica. S3–4: sobe carga nos principais, descida em 4 s. S5: mesma carga, subida explosiva. S6: semana leve (metade das séries). Recuperação amarela: só os 3 primeiros exercícios. Vermelha: descanso.";

export const BASIC_STRENGTH_ROUTINE: RoutineDay[] = [
  {
    name: "A · Agachamento",
    weekday: 2,
    notes: `Pernas. Evite na véspera do sparring mais duro. ${BLOCK_NOTES}`,
    items: [
      { name: "Agachamento livre", group: "Quadríceps", equipment: "Barra", sets: 4, repMin: 5, repMax: 6, rest: 180, notes: "Exercício principal · Cadência 3010 · PSE 8" },
      { name: "Leg press", group: "Quadríceps", equipment: "Máquina", sets: 3, repMin: 10, repMax: 12, rest: 90, notes: "Cadência 2010 · PSE 8 · joelhos a ~90°, lombar no encosto" },
      { name: "Mesa flexora", group: "Posteriores", equipment: "Máquina", sets: 3, repMin: 10, repMax: 12, rest: 75, notes: "Cadência 2011 · PSE 8" },
      { name: "Panturrilha", group: "Panturrilhas", equipment: "Máquina", sets: 3, repMin: 12, repMax: 15, rest: 60, notes: "Cadência 2011 · PSE 7" },
      { name: "Prancha", group: "Abdômen", equipment: "Peso corporal", sets: 3, repMin: 30, repMax: 45, rest: 60, notes: "Reps = segundos · PSE 7" },
    ],
  },
  {
    name: "B · Supino",
    weekday: 4,
    notes: `Parte de cima. ${BLOCK_NOTES}`,
    items: [
      { name: "Supino reto com barra", group: "Peito", equipment: "Barra", sets: 4, repMin: 5, repMax: 6, rest: 180, notes: "Exercício principal · Cadência 3010 · PSE 8" },
      { name: "Barra fixa", group: "Costas", equipment: "Peso corporal", sets: 4, repMin: 5, repMax: 8, rest: 120, notes: "Cadência 2010 · PSE 8 · use assistência (máquina/elástico) se precisar" },
      { name: "Supino inclinado com halteres", group: "Peito", equipment: "Halteres", sets: 3, repMin: 8, repMax: 10, rest: 90, notes: "Cadência 2010 · PSE 8" },
      { name: "Remada curvada com barra", group: "Costas", equipment: "Barra", sets: 3, repMin: 8, repMax: 10, rest: 90, notes: "Cadência 2011 · PSE 8 · coluna neutra" },
      { name: "Rosca direta", group: "Bíceps", equipment: "Barra", sets: 2, repMin: 10, repMax: 12, rest: 60, notes: "Cadência 2010 · PSE 7" },
      { name: "Tríceps na polia", group: "Tríceps", equipment: "Polia", sets: 2, repMin: 10, repMax: 12, rest: 60, notes: "Cadência 2010 · PSE 7" },
    ],
  },
  {
    name: "C · Terra",
    weekday: 5,
    notes: `Pernas e posteriores. Evite na véspera do sparring mais duro. ${BLOCK_NOTES}`,
    items: [
      { name: "Levantamento terra", group: "Posteriores", equipment: "Barra", sets: 4, repMin: 4, repMax: 5, rest: 180, notes: "Exercício principal · Cadência 20X1 (subida explosiva) · PSE 8" },
      { name: "Hack squat", group: "Quadríceps", equipment: "Máquina", sets: 3, repMin: 8, repMax: 10, rest: 120, notes: "Cadência 2010 · PSE 8" },
      { name: "Levantamento terra romeno", group: "Posteriores", equipment: "Barra", sets: 3, repMin: 8, repMax: 10, rest: 90, notes: "Stiff · Cadência 3010 · PSE 7" },
      { name: "Farmer's walk", group: "Pegada e core", equipment: "Halteres", sets: 3, repMin: 30, repMax: 40, rest: 90, notes: "Reps = metros · halter pesado em cada mão · PSE 7" },
      { name: "Abdominal na polia", group: "Abdômen", equipment: "Polia", sets: 3, repMin: 10, repMax: 12, rest: 60, notes: "Cadência 2010 · PSE 7 · alternativa: elevação de pernas" },
    ],
  },
  {
    name: "D · Desenvolvimento",
    weekday: 6,
    notes: `Parte de cima. ${BLOCK_NOTES}`,
    items: [
      { name: "Desenvolvimento militar em pé", group: "Ombros", equipment: "Barra", sets: 4, repMin: 5, repMax: 6, rest: 150, notes: "Exercício principal · Cadência 2010 · PSE 8" },
      { name: "Remada unilateral com halter", group: "Costas", equipment: "Halteres", sets: 4, repMin: 8, repMax: 10, rest: 90, notes: "Cada lado · Cadência 2011 · PSE 8" },
      { name: "Puxada frontal", group: "Costas", equipment: "Polia", sets: 3, repMin: 8, repMax: 10, rest: 90, notes: "Cadência 2011 · PSE 8" },
      { name: "Supino com halteres", group: "Peito", equipment: "Halteres", sets: 3, repMin: 8, repMax: 10, rest: 90, notes: "Cadência 2010 · PSE 8" },
      { name: "Elevação lateral", group: "Ombros", equipment: "Halteres", sets: 3, repMin: 12, repMax: 15, rest: 60, notes: "Cadência 2011 · PSE 7" },
      { name: "Hiperextensão lombar", group: "Lombar", equipment: "Banco romano", sets: 3, repMin: 12, repMax: 15, rest: 60, notes: "Cadência 2011 · PSE 7" },
    ],
  },
];

const URL_RE = /https?:\/\/[^\s)]+/i;

/**
 * Link de vídeo de um exercício: usa o link colado nas notas do exercício, se houver;
 * caso contrário, abre uma busca no YouTube pela execução correta.
 */
export function exerciseVideo(ex: Pick<Exercise, "name" | "notes"> | undefined | null): { url: string; custom: boolean } | null {
  if (!ex) return null;
  const custom = ex.notes?.match(URL_RE)?.[0];
  if (custom) return { url: custom, custom: true };
  return { url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} execução correta`)}`, custom: false };
}

const norm = (s: string) => s.trim().toLowerCase();

/**
 * Substitui a rotina semanal pela rotina indicada. Exercícios já existentes (mesmo nome)
 * são reaproveitados — o histórico de cargas é mantido. Treinos já registrados não são
 * alterados (apenas perdem o vínculo com o modelo antigo).
 */
export async function applyRoutine(sb: SupabaseClient, routine: RoutineDay[], exercises: Exercise[]): Promise<void> {
  const byName = new Map(exercises.map((e) => [norm(e.name), e]));
  const ids = new Map<string, string>();

  for (const day of routine) {
    for (const it of day.items) {
      const key = norm(it.name);
      if (ids.has(key)) continue;
      const existing = byName.get(key);
      if (existing) {
        if (existing.archived) {
          const { error } = await sb.from("exercises").update({ archived: false }).eq("id", existing.id);
          if (error) throw error;
        }
        ids.set(key, existing.id);
      } else {
        const { data, error } = await sb.from("exercises").insert({ name: it.name, muscle_group: it.group, equipment: it.equipment }).select("id").single();
        if (error) throw error;
        ids.set(key, data.id as string);
      }
    }
  }

  const { data: oldTemplates, error: e1 } = await sb.from("workout_templates").select("id");
  if (e1) throw e1;
  if (oldTemplates?.length) {
    const { error } = await sb.from("workout_templates").delete().in("id", oldTemplates.map((t) => t.id));
    if (error) throw error;
  }

  for (const day of routine) {
    const { data: tpl, error } = await sb.from("workout_templates").insert({ name: day.name, weekday: day.weekday, position: day.weekday, notes: day.notes, active: true }).select("id").single();
    if (error) throw error;
    const rows = day.items.map((it, i) => ({
      template_id: tpl.id,
      exercise_id: ids.get(norm(it.name)),
      position: i,
      sets: it.sets,
      rep_min: it.repMin,
      rep_max: it.repMax,
      rest_seconds: it.rest,
      notes: it.notes,
    }));
    const { error: e2 } = await sb.from("template_exercises").insert(rows);
    if (e2) throw e2;
  }

  const { data: u } = await sb.auth.getUser();
  if (u.user) {
    const days = [...new Set(routine.map((d) => d.weekday))].sort();
    await sb.from("profiles").update({ strength_days: days }).eq("id", u.user.id);
  }
}
