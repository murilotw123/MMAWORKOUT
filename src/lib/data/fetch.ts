import type { SupabaseClient } from "@supabase/supabase-js";
import { DATASET_TABLES, emptyDataset, type Dataset } from "../analytics/dataset";
import type { Profile } from "../types";

const PAGE = 1000;

/** Busca todas as linhas de uma tabela (paginando de 1000 em 1000). RLS restringe ao usuário. */
export async function fetchAll<T>(sb: SupabaseClient, table: string, order = "created_at", ascending = true): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from(table).select("*").order(order, { ascending }).order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

export async function fetchProfile(sb: SupabaseClient): Promise<Profile | null> {
  const { data, error } = await sb.from("profiles").select("*").maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

/** Carrega todo o conjunto de dados do usuário usado nas análises. */
export async function fetchDataset(sb: SupabaseClient): Promise<Dataset> {
  const ds = emptyDataset();
  const entries = Object.entries(DATASET_TABLES) as [keyof typeof DATASET_TABLES, string][];
  const [profile, ...rows] = await Promise.all([fetchProfile(sb), ...entries.map(([, t]) => fetchAll(sb, t))]);
  ds.profile = profile;
  entries.forEach(([k], i) => {
    (ds as Record<string, unknown>)[k] = rows[i];
  });
  return ds;
}

const PG_MESSAGES: Record<string, string> = {
  "23505": "Já existe um registro com esses dados (por exemplo, para a mesma data).",
  "23503": "Este registro está em uso por outros dados e não pode ser removido. Considere arquivá-lo.",
  "23514": "Algum valor está fora do intervalo permitido.",
  "23502": "Preencha os campos obrigatórios.",
  "42501": "Você não tem permissão para esta ação.",
  "22P02": "Formato de valor inválido.",
};

export function friendlyError(e: unknown): string {
  if (!e) return "Erro desconhecido.";
  const err = e as { code?: string; message?: string };
  if (err.code && PG_MESSAGES[err.code]) return PG_MESSAGES[err.code];
  if (err.message?.includes("Failed to fetch")) return "Sem conexão com o servidor. Verifique sua internet.";
  return err.message ?? String(e);
}
