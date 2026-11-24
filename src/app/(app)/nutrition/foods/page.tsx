"use client";
import { Plus, Search, Star } from "lucide-react";
import { useState } from "react";
import { PageHeader, SubTabs } from "@/components/layout/page-header";
import { FormSheet, Input, type FieldDef } from "@/components/ui/form";
import { Badge, Button, Card, EmptyState, ErrorState, PageLoading } from "@/components/ui/primitives";
import { useMutate, useTable } from "@/lib/data/hooks";
import { NUTRITION_TABS } from "@/lib/nav";
import type { FoodItem } from "@/lib/types";
import { fmtNum } from "@/lib/units";

export default function FoodsPage() {
  const foods = useTable("food_items", "name");
  const m = useMutate();
  const [q, setQ] = useState("");
  const [sheet, setSheet] = useState<{ open: boolean; rec?: FoodItem | null }>({ open: false });

  if (foods.isLoading) return <PageLoading />;
  if (foods.error) return <ErrorState error={foods.error} onRetry={foods.refetch} />;
  const list = (foods.data ?? []).filter((f) => f.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite) || a.name.localeCompare(b.name));

  const fields: FieldDef[] = [
    { name: "name", label: "Nome", type: "text", required: true },
    { name: "brand", label: "Marca", type: "text" },
    { name: "serving_size", label: "Porção de referência", type: "number", required: true, min: 0.1, half: true },
    { name: "serving_unit", label: "Unidade", type: "text", required: true, list: ["g", "ml", "unidade", "fatia", "colher (sopa)"], half: true },
    { name: "kcal", label: "Calorias (kcal)", type: "number", min: 0, half: true },
    { name: "protein_g", label: "Proteínas (g)", type: "number", min: 0, half: true },
    { name: "carbs_g", label: "Carboidratos (g)", type: "number", min: 0, half: true },
    { name: "fat_g", label: "Gorduras (g)", type: "number", min: 0, half: true },
    { name: "source", label: "Origem dos dados", type: "select", required: true, options: [{ value: "label", label: "Rótulo da embalagem" }, { value: "manual", label: "Manual / tabela" }, { value: "open_food_facts", label: "Open Food Facts" }] },
    { name: "is_favorite", label: "Favorito", type: "toggle" },
  ];

  return (
    <div>
      <PageHeader
        title="Alimentação"
        action={
          <Button size="sm" onClick={() => setSheet({ open: true, rec: null })}>
            <Plus className="h-4 w-4" /> Alimento
          </Button>
        }
      />
      <SubTabs tabs={NUTRITION_TABS} />
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar no seu banco de alimentos" className="pl-9" />
      </div>
      {list.length === 0 ? (
        <EmptyState title="Banco de alimentos vazio" description="Cadastre alimentos que você consome com frequência (valores do rótulo) ou salve resultados da busca Open Food Facts ao registrar refeições." />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {list.map((f) => (
            <button key={f.id} onClick={() => setSheet({ open: true, rec: f })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/60">
              {f.is_favorite && <Star className="h-4 w-4 shrink-0 fill-warn text-warn" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {f.name} {f.brand && <span className="text-subtle">· {f.brand}</span>}
                </p>
                <p className="text-xs text-muted">
                  {fmtNum(f.serving_size)} {f.serving_unit}: {f.kcal ?? "?"} kcal · P {f.protein_g ?? "?"} · C {f.carbs_g ?? "?"} · G {f.fat_g ?? "?"}
                </p>
              </div>
              <Badge>{f.source === "open_food_facts" ? "OFF" : f.source === "label" ? "rótulo" : "manual"}</Badge>
            </button>
          ))}
        </Card>
      )}
      <FormSheet
        open={sheet.open}
        onClose={() => setSheet({ open: false })}
        title={sheet.rec ? "Editar alimento" : "Novo alimento"}
        fields={fields}
        initial={sheet.rec ? { ...sheet.rec } : { name: "", brand: "", serving_size: 100, serving_unit: "g", kcal: "", protein_g: "", carbs_g: "", fat_g: "", source: "label", is_favorite: false }}
        intro={<p className="text-xs text-muted">Valores por porção de referência. Campos vazios ficam como “não informado”.</p>}
        onSubmit={async (v) => {
          const payload = {
            name: v.name as string,
            brand: (v.brand as string) || null,
            serving_size: Number(v.serving_size),
            serving_unit: v.serving_unit as string,
            kcal: v.kcal as number | null,
            protein_g: v.protein_g as number | null,
            carbs_g: v.carbs_g as number | null,
            fat_g: v.fat_g as number | null,
            source: v.source as FoodItem["source"],
            is_favorite: Boolean(v.is_favorite),
          };
          if (sheet.rec) await m.update("food_items", sheet.rec.id, payload);
          else await m.insert("food_items", { ...payload, external_id: null });
        }}
        onDelete={sheet.rec ? () => m.remove("food_items", sheet.rec!.id) : undefined}
      />
    </div>
  );
}
