"use client";
import { Check, Pill, Plus } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { FormSheet, type FieldDef } from "@/components/ui/form";
import { useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, EmptyState, ErrorState, InfoNote, PageLoading, SectionTitle, cn } from "@/components/ui/primitives";
import { useDataset, useMutate } from "@/lib/data/hooks";
import { addDays, dateRange, formatDate, today } from "@/lib/dates";
import { SUPPLEMENT_PRESETS } from "@/lib/labels";
import type { Supplement } from "@/lib/types";

export default function SupplementsPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const m = useMutate();
  const { toast } = useUi();
  const [sheet, setSheet] = useState<{ open: boolean; rec?: Supplement | null; preset?: string }>({ open: false });
  const t = today();

  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;

  const active = ds.supplements.filter((s) => s.active).sort((a, b) => a.name.localeCompare(b.name));
  const inactive = ds.supplements.filter((s) => !s.active);
  const last14 = dateRange(addDays(t, -13), t);
  const log = (sid: string, d: string) => ds.supplementLogs.find((l) => l.supplement_id === sid && l.taken_on === d);

  const toggle = async (s: Supplement, d: string) => {
    const existing = log(s.id, d);
    try {
      if (existing) await m.update("supplement_logs", existing.id, { taken: !existing.taken });
      else await m.insert("supplement_logs", { supplement_id: s.id, taken_on: d, taken: true, notes: null });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  const fields: FieldDef[] = [
    { name: "name", label: "Nome", type: "text", required: true, list: SUPPLEMENT_PRESETS },
    { name: "dose", label: "Dose (como orientado a você)", type: "text", placeholder: "ex.: 1 cápsula", half: true },
    { name: "time_of_day", label: "Horário", type: "text", list: ["Manhã", "Almoço", "Tarde", "Pré-treino", "Pós-treino", "Noite"], half: true },
    { name: "frequency", label: "Frequência", type: "text", list: ["Diária", "Dias de treino", "3x por semana", "Semanal"] },
    { name: "start_date", label: "Início", type: "date", half: true },
    { name: "end_date", label: "Término", type: "date", half: true },
    { name: "active", label: "Em uso", type: "toggle" },
    { name: "notes", label: "Observações", type: "textarea", placeholder: "Marca, quem prescreveu, motivo..." },
  ];

  return (
    <div>
      <PageHeader
        title="Suplementos"
        subtitle="Organizador de registros."
        action={
          <Button size="sm" onClick={() => setSheet({ open: true, rec: null })}>
            <Plus className="h-4 w-4" /> Suplemento
          </Button>
        }
      />
      <InfoNote>O app não recomenda doses nem altera tratamentos — apenas registra o que você informar. Dúvidas sobre suplementação devem ser tratadas com médico ou nutricionista.</InfoNote>

      <SectionTitle>Hoje · {formatDate(t, { withWeekday: true })}</SectionTitle>
      {active.length === 0 ? (
        <EmptyState
          icon={<Pill className="h-8 w-8" />}
          title="Nenhum suplemento cadastrado"
          description="Cadastre apenas o que você realmente utiliza."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {SUPPLEMENT_PRESETS.slice(0, 5).map((p) => (
                <Button key={p} size="sm" variant="secondary" onClick={() => setSheet({ open: true, rec: null, preset: p })}>
                  {p}
                </Button>
              ))}
            </div>
          }
        />
      ) : (
        <div className="space-y-2">
          {active.map((s) => {
            const taken = log(s.id, t)?.taken;
            const adh = last14.filter((d) => log(s.id, d)?.taken).length;
            return (
              <Card key={s.id} className="p-3">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => toggle(s, t)}
                    aria-label={taken ? "Desmarcar" : "Marcar como tomado"}
                    className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-colors", taken ? "border-accent bg-accent text-black" : "border-line text-transparent hover:border-accent/50")}
                  >
                    <Check className="h-5 w-5" />
                  </button>
                  <button className="min-w-0 flex-1 text-left" onClick={() => setSheet({ open: true, rec: s })}>
                    <p className="text-sm font-medium">{s.name}</p>
                    <p className="truncate text-xs text-muted">{[s.dose, s.time_of_day, s.frequency].filter(Boolean).join(" · ") || "Sem detalhes"}</p>
                  </button>
                  <Badge>{adh}/14 dias</Badge>
                </div>
                <div className="mt-2 flex gap-[3px]">
                  {last14.map((d) => (
                    <button key={d} onClick={() => toggle(s, d)} title={formatDate(d)} className={cn("h-4 flex-1 rounded-[3px]", log(s.id, d)?.taken ? "bg-accent" : "bg-surface-3")} />
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {inactive.length > 0 && (
        <>
          <SectionTitle>Fora de uso</SectionTitle>
          <Card className="divide-y divide-line/60 p-0">
            {inactive.map((s) => (
              <button key={s.id} onClick={() => setSheet({ open: true, rec: s })} className="flex w-full justify-between px-4 py-3 text-left text-sm text-muted">
                {s.name}
                <span className="text-xs">{s.end_date ? `até ${formatDate(s.end_date, { withYear: true })}` : ""}</span>
              </button>
            ))}
          </Card>
        </>
      )}

      <FormSheet
        open={sheet.open}
        onClose={() => setSheet({ open: false })}
        title={sheet.rec ? "Editar suplemento" : "Novo suplemento"}
        fields={fields}
        initial={sheet.rec ? { ...sheet.rec } : { name: sheet.preset ?? "", dose: "", time_of_day: "", frequency: "Diária", start_date: t, end_date: "", active: true, notes: "" }}
        onSubmit={async (v) => {
          if (v.start_date && v.end_date && String(v.end_date) < String(v.start_date)) throw new Error("Término antes do início.");
          const payload = {
            name: v.name as string,
            dose: (v.dose as string) || null,
            time_of_day: (v.time_of_day as string) || null,
            frequency: (v.frequency as string) || null,
            start_date: (v.start_date as string) || null,
            end_date: (v.end_date as string) || null,
            active: Boolean(v.active),
            notes: (v.notes as string) || null,
          };
          if (sheet.rec) await m.update("supplements", sheet.rec.id, payload);
          else await m.insert("supplements", payload);
        }}
        onDelete={sheet.rec ? () => m.remove("supplements", sheet.rec!.id) : undefined}
      />
    </div>
  );
}
