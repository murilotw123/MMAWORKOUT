"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type { Dataset } from "../analytics/dataset";
import { getSupabase } from "../supabase/client";
import type { Insert, Row, TableName } from "../types";
import { DEFAULT_UNITS, type UnitPrefs } from "../units";
import { fetchAll, fetchDataset, friendlyError } from "./fetch";

export const DATASET_KEY = ["dataset"] as const;

export function useDataset() {
  return useQuery<Dataset>({ queryKey: DATASET_KEY, queryFn: () => fetchDataset(getSupabase()), staleTime: 60_000 });
}

export function useUnits(): UnitPrefs {
  const { data } = useDataset();
  return useMemo(
    () => (data?.profile ? { weight: data.profile.weight_unit, length: data.profile.length_unit } : DEFAULT_UNITS),
    [data?.profile],
  );
}

/** Tabelas fora do dataset principal (banco de alimentos, IA, auditoria...). */
export function useTable<T extends TableName>(table: T, order = "created_at", ascending = true, enabled = true) {
  return useQuery<Row<T>[]>({
    queryKey: ["table", table, order, ascending],
    queryFn: () => fetchAll<Row<T>>(getSupabase(), table, order, ascending),
    enabled,
  });
}

type MutateArgs =
  | { op: "insert"; table: TableName; values: Record<string, unknown> | Record<string, unknown>[] }
  | { op: "update"; table: TableName; id: string; values: Record<string, unknown> }
  | { op: "delete"; table: TableName; id: string }
  | { op: "upsert"; table: TableName; values: Record<string, unknown> | Record<string, unknown>[]; onConflict: string };

async function runMutation(args: MutateArgs) {
  const sb = getSupabase();
  let res;
  switch (args.op) {
    case "insert":
      res = await sb.from(args.table).insert(args.values).select();
      break;
    case "update":
      res = await sb.from(args.table).update(args.values).eq("id", args.id).select();
      break;
    case "delete":
      res = await sb.from(args.table).delete().eq("id", args.id).select();
      break;
    case "upsert":
      res = await sb.from(args.table).upsert(args.values, { onConflict: args.onConflict }).select();
      break;
  }
  if (res.error) throw new Error(friendlyError(res.error));
  if ((args.op === "update" || args.op === "delete") && !res.data?.length) {
    throw new Error("Registro não encontrado ou sem permissão.");
  }
  return res.data;
}

/** Mutação genérica que invalida o dataset e as tabelas afetadas. */
export function useMutate() {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: runMutation,
    onSuccess: (_d, args) => {
      qc.invalidateQueries({ queryKey: DATASET_KEY });
      qc.invalidateQueries({ queryKey: ["table", args.table] });
      qc.invalidateQueries({ queryKey: ["table", "audit_log"] });
    },
  });
  return {
    pending: m.isPending,
    insert: <T extends TableName>(table: T, values: Partial<Insert<T>> | Partial<Insert<T>>[]) =>
      m.mutateAsync({ op: "insert", table, values: values as Record<string, unknown> }),
    update: <T extends TableName>(table: T, id: string, values: Partial<Insert<T>>) =>
      m.mutateAsync({ op: "update", table, id, values: values as Record<string, unknown> }),
    remove: (table: TableName, id: string) => m.mutateAsync({ op: "delete", table, id }),
    upsert: <T extends TableName>(table: T, values: Partial<Insert<T>> | Partial<Insert<T>>[], onConflict: string) =>
      m.mutateAsync({ op: "upsert", table, values: values as Record<string, unknown>, onConflict }),
  };
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: Record<string, unknown>) => {
      const sb = getSupabase();
      const { data: u } = await sb.auth.getUser();
      if (!u.user) throw new Error("Sessão expirada. Entre novamente.");
      const { error } = await sb.from("profiles").update(values).eq("id", u.user.id);
      if (error) throw new Error(friendlyError(error));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: DATASET_KEY });
      qc.invalidateQueries({ queryKey: ["table", "audit_log"] });
    },
  });
}
