"use client";
import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { Input, Label, Select } from "@/components/ui/form";
import { Sheet, useUi } from "@/components/ui/overlay";
import { Button } from "@/components/ui/primitives";
import { useMutate } from "@/lib/data/hooks";
import type { Exercise } from "@/lib/types";

export function ExercisePicker({ open, exercises, onClose, onPick }: { open: boolean; exercises: Exercise[]; onClose: () => void; onPick: (e: Exercise) => void }) {
  const m = useMutate();
  const { toast } = useUi();
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [group, setGroup] = useState("");
  const [equip, setEquip] = useState("");
  const groups = [...new Set(exercises.map((e) => e.muscle_group).filter(Boolean))] as string[];
  const list = exercises.filter((e) => !e.archived && e.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));

  const create = async () => {
    if (!q.trim()) return toast("Informe o nome do exercício.", "error");
    try {
      const rows = (await m.insert("exercises", { name: q.trim(), muscle_group: group || null, equipment: equip || null, notes: null, archived: false })) as Exercise[];
      toast("Exercício criado");
      setCreating(false);
      setQ("");
      onPick(rows[0]);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Escolher exercício">
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar ou digitar novo" className="pl-9" />
      </div>
      {creating ? (
        <div className="space-y-3 rounded-xl bg-surface-2 p-3">
          <p className="text-sm font-medium">Novo exercício: {q || "—"}</p>
          <div>
            <Label>Grupo muscular</Label>
            <Input list="groups" value={group} onChange={(e) => setGroup(e.target.value)} />
            <datalist id="groups">
              {groups.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </div>
          <div>
            <Label>Equipamento</Label>
            <Select value={equip} onChange={(e) => setEquip(e.target.value)}>
              <option value="">—</option>
              {["Máquina", "Polia", "Barra", "Halteres", "Peso corporal", "Kettlebell", "Elástico", "Outro"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setCreating(false)}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={create} loading={m.pending}>
              Criar e adicionar
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="max-h-[50dvh] divide-y divide-line/60 overflow-y-auto">
            {list.map((e) => (
              <button key={e.id} onClick={() => onPick(e)} className="flex w-full items-center justify-between px-1 py-3 text-left hover:bg-surface-2/60">
                <span className="text-sm">{e.name}</span>
                <span className="text-xs text-subtle">{e.muscle_group}</span>
              </button>
            ))}
            {!list.length && <p className="py-4 text-center text-sm text-muted">Nenhum exercício encontrado.</p>}
          </div>
          <Button variant="outline" className="mt-3 w-full" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> Criar novo exercício{q ? `: ${q}` : ""}
          </Button>
        </>
      )}
    </Sheet>
  );
}
