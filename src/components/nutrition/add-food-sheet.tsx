"use client";
import { Globe, Loader2, Search, Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Input, Label, Toggle } from "@/components/ui/form";
import { Sheet, useUi } from "@/components/ui/overlay";
import { Badge, Button, Segmented } from "@/components/ui/primitives";
import type { FoodSearchResult } from "@/app/api/food-search/route";
import { useMutate, useTable } from "@/lib/data/hooks";
import { mealLabel } from "@/lib/labels";
import type { FoodItem, FoodLog } from "@/lib/types";
import { fmtNum, round } from "@/lib/units";

type Source = { name: string; brand?: string | null; serving_size: number; serving_unit: string; kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null; food_item_id?: string | null; external?: FoodSearchResult };

function scale(v: number | null, factor: number): number | null {
  return v === null || v === undefined ? null : round(Number(v) * factor, 1);
}

/** Adiciona ou edita um item do diário alimentar. */
export function AddFoodSheet({
  open,
  onClose,
  date,
  meal,
  recent,
  edit,
}: {
  open: boolean;
  onClose: () => void;
  date: string;
  meal: string;
  recent: FoodLog[];
  edit?: FoodLog | null;
}) {
  const m = useMutate();
  const { toast } = useUi();
  const foods = useTable("food_items", "name", true, open);
  const [tab, setTab] = useState<"bank" | "search" | "recent" | "manual">("bank");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Source | null>(null);
  const [qty, setQty] = useState("");
  const [manual, setManual] = useState({ name: "", quantity: "", unit: "g", kcal: "", protein_g: "", carbs_g: "", fat_g: "" });
  const [isEstimate, setIsEstimate] = useState(false);
  const [saveToBank, setSaveToBank] = useState(false);
  const [busy, setBusy] = useState(false);
  const [remote, setRemote] = useState<{ loading: boolean; results: FoodSearchResult[]; error?: string; source?: string }>({ loading: false, results: [] });

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setPicked(null);
    setQ("");
    setRemote({ loading: false, results: [] });
    setSaveToBank(false);
    if (edit) {
      setTab("manual");
      setManual({
        name: edit.name,
        quantity: String(edit.quantity),
        unit: edit.unit,
        kcal: edit.kcal?.toString() ?? "",
        protein_g: edit.protein_g?.toString() ?? "",
        carbs_g: edit.carbs_g?.toString() ?? "",
        fat_g: edit.fat_g?.toString() ?? "",
      });
      setIsEstimate(edit.is_estimate);
    } else {
      setTab("bank");
      setManual({ name: "", quantity: "", unit: "g", kcal: "", protein_g: "", carbs_g: "", fat_g: "" });
      setIsEstimate(false);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, edit]);

  const bank = useMemo(() => {
    const list = (foods.data ?? []).filter((f) => f.name.toLowerCase().includes(q.toLowerCase()));
    return list.sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite) || a.name.localeCompare(b.name));
  }, [foods.data, q]);

  const recentUnique = useMemo(() => {
    const seen = new Set<string>();
    return [...recent]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .filter((r) => {
        const key = r.name.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return r.name.toLowerCase().includes(q.toLowerCase());
      })
      .slice(0, 40);
  }, [recent, q]);

  const searchRemote = async () => {
    if (q.trim().length < 2) return;
    setRemote({ loading: true, results: [] });
    try {
      const res = await fetch(`/api/food-search?q=${encodeURIComponent(q.trim())}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Erro na busca");
      setRemote({ loading: false, results: json.results, source: json.source });
    } catch (e) {
      setRemote({ loading: false, results: [], error: e instanceof Error ? e.message : "Erro" });
    }
  };

  const pick = (s: Source, defaultQty?: number) => {
    setPicked(s);
    setQty(String(defaultQty ?? s.serving_size));
  };

  const factor = picked && qty ? Number(qty) / Number(picked.serving_size) : 0;

  const submit = async () => {
    setBusy(true);
    try {
      let payload: Partial<FoodLog>;
      if (picked && tab !== "manual") {
        const quantity = Number(qty);
        if (!quantity || quantity <= 0) throw new Error("Informe a quantidade.");
        let foodItemId = picked.food_item_id ?? null;
        if (picked.external && saveToBank) {
          const rows = (await m.insert("food_items", {
            name: picked.name,
            brand: picked.brand ?? null,
            serving_size: 100,
            serving_unit: picked.serving_unit,
            kcal: picked.kcal,
            protein_g: picked.protein_g,
            carbs_g: picked.carbs_g,
            fat_g: picked.fat_g,
            source: "open_food_facts",
            external_id: picked.external.external_id,
            is_favorite: false,
          })) as FoodItem[];
          foodItemId = rows[0].id;
        }
        payload = {
          name: picked.brand ? `${picked.name} (${picked.brand})` : picked.name,
          quantity,
          unit: picked.serving_unit,
          kcal: scale(picked.kcal, factor),
          protein_g: scale(picked.protein_g, factor),
          carbs_g: scale(picked.carbs_g, factor),
          fat_g: scale(picked.fat_g, factor),
          food_item_id: foodItemId,
          is_estimate: isEstimate,
        };
      } else {
        if (!manual.name.trim()) throw new Error("Informe o nome do alimento.");
        const quantity = Number(manual.quantity.replace(",", "."));
        if (!quantity || quantity <= 0) throw new Error("Informe a quantidade.");
        const n = (s: string) => {
          if (s.trim() === "") return null;
          const v = Number(s.replace(",", "."));
          if (Number.isNaN(v) || v < 0) throw new Error("Valores nutricionais inválidos.");
          return v;
        };
        payload = { name: manual.name.trim(), quantity, unit: manual.unit || "g", kcal: n(manual.kcal), protein_g: n(manual.protein_g), carbs_g: n(manual.carbs_g), fat_g: n(manual.fat_g), is_estimate: isEstimate, food_item_id: edit?.food_item_id ?? null };
        if (saveToBank && !edit) {
          await m.insert("food_items", { name: payload.name!, brand: null, serving_size: quantity, serving_unit: payload.unit!, kcal: payload.kcal ?? null, protein_g: payload.protein_g ?? null, carbs_g: payload.carbs_g ?? null, fat_g: payload.fat_g ?? null, source: "manual", external_id: null, is_favorite: false });
        }
      }
      if (edit) await m.update("food_logs", edit.id, payload);
      else await m.insert("food_logs", { ...payload, eaten_on: date, meal, notes: null } as Partial<FoodLog>);
      toast(edit ? "Item atualizado" : "Alimento adicionado");
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    } finally {
      setBusy(false);
    }
  };

  const list = (items: Source[], extra?: (s: Source) => React.ReactNode) => (
    <div className="max-h-[42dvh] divide-y divide-line/60 overflow-y-auto">
      {items.map((s, i) => (
        <button key={i} onClick={() => pick(s)} className="flex w-full items-center gap-2 px-1 py-2.5 text-left hover:bg-surface-2/60">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm">
              {s.name} {s.brand && <span className="text-subtle">· {s.brand}</span>}
            </p>
            <p className="text-[11px] text-muted">
              {fmtNum(s.serving_size)} {s.serving_unit}: {s.kcal ?? "?"} kcal · P {s.protein_g ?? "?"} · C {s.carbs_g ?? "?"} · G {s.fat_g ?? "?"}
            </p>
          </div>
          {extra?.(s)}
        </button>
      ))}
    </div>
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={edit ? "Editar alimento" : `Adicionar · ${mealLabel(meal)}`}
      footer={
        (picked || tab === "manual") && (
          <Button className="w-full" onClick={submit} loading={busy}>
            {edit ? "Salvar" : "Adicionar"}
          </Button>
        )
      }
    >
      {!edit && !picked && (
        <>
          <Segmented
            value={tab}
            onChange={setTab}
            className="mb-3"
            options={[
              { value: "bank", label: "Meus alimentos" },
              { value: "recent", label: "Recentes" },
              { value: "search", label: "Buscar" },
              { value: "manual", label: "Manual" },
            ]}
          />
          {tab !== "manual" && (
            <form
              className="relative mb-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (tab === "search") searchRemote();
              }}
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === "search" ? "Buscar na base Open Food Facts e pressionar Enter" : "Filtrar"} className="pl-9" />
            </form>
          )}
        </>
      )}

      {picked ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="font-medium">{picked.name}</p>
            <p className="text-xs text-muted">
              Referência: {fmtNum(picked.serving_size)} {picked.serving_unit}
              {picked.external && " · Open Food Facts (por 100 g/ml)"}
            </p>
          </div>
          <div>
            <Label htmlFor="pk-qty">Quantidade ({picked.serving_unit})</Label>
            <Input id="pk-qty" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value.replace(",", "."))} autoFocus />
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              ["kcal", scale(picked.kcal, factor)],
              ["Prot.", scale(picked.protein_g, factor)],
              ["Carb.", scale(picked.carbs_g, factor)],
              ["Gord.", scale(picked.fat_g, factor)],
            ].map(([l, v]) => (
              <div key={l as string} className="rounded-xl bg-surface-2 py-2">
                <p className="tabular text-base font-semibold">{v === null ? "—" : fmtNum(v as number)}</p>
                <p className="text-[10px] text-subtle">{l}</p>
              </div>
            ))}
          </div>
          {[picked.kcal, picked.protein_g, picked.carbs_g, picked.fat_g].some((v) => v === null) && <p className="text-[11px] text-warn">Alguns valores não constam na base e ficarão como “não informado”.</p>}
          {picked.external && <Toggle checked={saveToBank} onChange={setSaveToBank} label="Salvar em Meus alimentos" />}
          <Toggle checked={isEstimate} onChange={setIsEstimate} label="Quantidade estimada" description="Marque se a porção foi estimada a olho." />
          <Button variant="ghost" size="sm" onClick={() => setPicked(null)}>
            ← Voltar à lista
          </Button>
        </div>
      ) : tab === "bank" ? (
        foods.isLoading ? (
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted" />
        ) : bank.length ? (
          list(
            bank.map((f) => ({ ...f, food_item_id: f.id })),
            (s) => bank.find((f) => f.id === s.food_item_id)?.is_favorite && <Star className="h-4 w-4 fill-warn text-warn" />,
          )
        ) : (
          <p className="py-6 text-center text-sm text-muted">Nenhum alimento salvo. Use “Buscar” ou “Manual”.</p>
        )
      ) : tab === "recent" ? (
        recentUnique.length ? (
          list(
            recentUnique.map((r) => ({ name: r.name, serving_size: Number(r.quantity), serving_unit: r.unit, kcal: r.kcal, protein_g: r.protein_g, carbs_g: r.carbs_g, fat_g: r.fat_g, food_item_id: r.food_item_id })),
          )
        ) : (
          <p className="py-6 text-center text-sm text-muted">Sem registros anteriores.</p>
        )
      ) : tab === "search" ? (
        <div>
          {remote.loading && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted" />}
          {remote.error && <p className="text-sm text-danger">{remote.error}</p>}
          {!remote.loading && !remote.error && !remote.results.length && (
            <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted">
              <Globe className="h-4 w-4" /> Digite e pressione Enter para buscar.
            </p>
          )}
          {remote.results.length > 0 && list(remote.results.map((r) => ({ ...r, external: r })), (s) => s.kcal === null && <Badge tone="yellow">sem kcal</Badge>)}
          {remote.source && <p className="mt-2 text-[10px] text-subtle">{remote.source}</p>}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Label htmlFor="mf-name" required>Alimento</Label>
            <Input id="mf-name" value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} placeholder="ex.: Arroz branco cozido" />
          </div>
          <div>
            <Label htmlFor="mf-qty" required>Quantidade</Label>
            <Input id="mf-qty" inputMode="decimal" value={manual.quantity} onChange={(e) => setManual({ ...manual, quantity: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="mf-unit">Unidade</Label>
            <Input id="mf-unit" list="units" value={manual.unit} onChange={(e) => setManual({ ...manual, unit: e.target.value })} />
            <datalist id="units">
              {["g", "ml", "unidade", "colher (sopa)", "xícara", "fatia", "porção"].map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>
          {(
            [
              ["kcal", "Calorias (kcal)"],
              ["protein_g", "Proteínas (g)"],
              ["carbs_g", "Carboidratos (g)"],
              ["fat_g", "Gorduras (g)"],
            ] as const
          ).map(([k, l]) => (
            <div key={k}>
              <Label htmlFor={`mf-${k}`}>{l}</Label>
              <Input id={`mf-${k}`} inputMode="decimal" value={manual[k]} onChange={(e) => setManual({ ...manual, [k]: e.target.value })} placeholder="não informado" />
            </div>
          ))}
          <p className="col-span-2 text-[11px] text-subtle">Deixe em branco o que não souber: o app registra como “não informado” e não inventa valores. Use o rótulo ou uma tabela confiável (ex.: TACO).</p>
          <div className="col-span-2">
            <Toggle checked={isEstimate} onChange={setIsEstimate} label="Valores estimados" description="Marque se calorias/macros foram aproximados." />
            {!edit && <Toggle checked={saveToBank} onChange={setSaveToBank} label="Salvar em Meus alimentos" />}
          </div>
        </div>
      )}
    </Sheet>
  );
}
