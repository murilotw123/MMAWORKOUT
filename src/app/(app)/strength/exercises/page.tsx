"use client";
import { Archive, Pencil, PlayCircle, Plus, Search, Trophy } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { SimpleLine } from "@/components/charts";
import { PageHeader } from "@/components/layout/page-header";
import { FormSheet, Input, type FieldDef } from "@/components/ui/form";
import { Badge, Button, Card, CardTitle, EmptyState, ErrorState, PageLoading, SectionTitle, Segmented, Stat } from "@/components/ui/primitives";
import type { Dataset } from "@/lib/analytics/dataset";
import { assessRecovery } from "@/lib/analytics/recovery";
import { exerciseHistory, loadEntries, loadSummary, personalRecords, strengthProgress, suggestProgression } from "@/lib/analytics/training";
import { useDataset, useMutate, useUnits } from "@/lib/data/hooks";
import { formatDate } from "@/lib/dates";
import { exerciseVideo } from "@/lib/routines";
import type { Exercise } from "@/lib/types";
import { fmtNum, kgTo, type UnitPrefs } from "@/lib/units";

export default function ExercisesPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Exercises />
    </Suspense>
  );
}

const STATUS_TONE = { improving: "green", stable: "neutral", stagnant: "yellow", declining: "red", insufficient: "neutral" } as const;

function Exercises() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const params = useSearchParams();
  const router = useRouter();
  const u = useUnits();
  const [q, setQ] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [edit, setEdit] = useState<{ open: boolean; ex?: Exercise | null }>({ open: false });
  const selectedId = params.get("id");

  const rows = useMemo(() => {
    if (!ds) return [];
    return ds.exercises
      .filter((e) => (showArchived ? e.archived : !e.archived) && e.name.toLowerCase().includes(q.toLowerCase()))
      .map((e) => {
        const hist = exerciseHistory(e.id, ds.sets, ds.sessions);
        return { e, hist, p: strengthProgress(hist), pr: personalRecords(hist) };
      })
      .sort((a, b) => a.e.name.localeCompare(b.e.name));
  }, [ds, q, showArchived]);

  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;

  const selected = selectedId ? ds.exercises.find((e) => e.id === selectedId) : null;
  if (selected) return <ExerciseDetail ds={ds} ex={selected} u={u} onEdit={() => setEdit({ open: true, ex: selected })} editSheet={<ExerciseForm open={edit.open} ex={edit.ex} onClose={() => setEdit({ open: false })} ds={ds} />} />;

  return (
    <div>
      <PageHeader
        title="Exercícios"
        subtitle="Biblioteca, recordes e evolução."
        back="/strength"
        action={
          <Button size="sm" onClick={() => setEdit({ open: true, ex: null })}>
            <Plus className="h-4 w-4" /> Novo
          </Button>
        }
      />
      <div className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar exercício" className="pl-9" />
        </div>
        <Segmented
          value={showArchived ? "a" : "x"}
          onChange={(v) => setShowArchived(v === "a")}
          options={[
            { value: "x", label: "Ativos" },
            { value: "a", label: "Arquivados" },
          ]}
          className="w-48"
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState title="Nenhum exercício" />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {rows.map(({ e, hist, p, pr }) => (
            <button key={e.id} onClick={() => router.push(`/strength/exercises?id=${e.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/60">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{e.name}</p>
                <p className="text-xs text-muted">
                  {[e.muscle_group, e.equipment].filter(Boolean).join(" · ")} · {hist.length} sessão(ões)
                </p>
              </div>
              <div className="text-right">
                {pr.bestE1rm && <p className="tabular text-xs text-muted">1RM est. {fmtNum(kgTo(pr.bestE1rm.value, u.weight))} {u.weight}</p>}
                {hist.length > 0 && <Badge tone={STATUS_TONE[p.status]}>{p.label}</Badge>}
              </div>
            </button>
          ))}
        </Card>
      )}
      <ExerciseForm open={edit.open} ex={edit.ex} onClose={() => setEdit({ open: false })} ds={ds} />
    </div>
  );
}

function ExerciseDetail({ ds, ex, u, onEdit, editSheet }: { ds: Dataset; ex: Exercise; u: UnitPrefs; onEdit: () => void; editSheet: React.ReactNode }) {
  const [metric, setMetric] = useState<"e1rm" | "top" | "volume">("e1rm");
  const hist = exerciseHistory(ex.id, ds.sets, ds.sessions);
  const pr = personalRecords(hist);
  const p = strengthProgress(hist);
  const plan = ds.templateExercises.find((te) => te.exercise_id === ex.id);
  const recovery = assessRecovery(ds.recovery, ds.profile, loadSummary(loadEntries(ds.sessions, ds.fights, ds.cardio)), ds.fights).status;
  const sug = suggestProgression(hist[hist.length - 1], plan, recovery);
  const data = hist.map((h) => ({
    date: h.date,
    value: metric === "e1rm" ? (h.bestE1rm !== null ? kgTo(h.bestE1rm, u.weight) : null) : metric === "top" ? (h.topWeight !== null ? kgTo(h.topWeight, u.weight) : null) : kgTo(h.volume, u.weight),
  }));

  return (
    <div>
      <PageHeader
        title={ex.name}
        subtitle={[ex.muscle_group, ex.equipment].filter(Boolean).join(" · ") || undefined}
        back="/strength/exercises"
        action={
          <>
            <a
              href={exerciseVideo(ex)?.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent-soft px-3 text-xs font-medium text-accent"
            >
              <PlayCircle className="h-4 w-4" /> Vídeo
            </a>
            <Button size="sm" variant="secondary" onClick={onEdit}>
              <Pencil className="h-4 w-4" /> Editar
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Status" value={<Badge tone={STATUS_TONE[p.status]} className="text-sm">{p.label}</Badge>} sub={p.detail} />
        <Stat label="1RM estimado" value={pr.bestE1rm ? fmtNum(kgTo(pr.bestE1rm.value, u.weight)) : "—"} unit={pr.bestE1rm ? u.weight : undefined} badge={<Trophy className="h-4 w-4 text-warn" />} sub={pr.bestE1rm ? `Epley · ${formatDate(pr.bestE1rm.date, { withYear: true })}` : "—"} />
        <Stat label="Maior carga" value={pr.maxWeight ? fmtNum(kgTo(pr.maxWeight.value, u.weight)) : "—"} unit={pr.maxWeight ? u.weight : undefined} sub={pr.maxWeight ? `× ${pr.maxWeight.reps ?? "?"} · ${formatDate(pr.maxWeight.date)}` : "—"} />
        <Stat label="Maior volume" value={pr.maxVolume ? fmtNum(kgTo(pr.maxVolume.value, u.weight), 0) : "—"} unit={pr.maxVolume ? u.weight : undefined} sub={pr.maxVolume ? `carga × reps · ${formatDate(pr.maxVolume.date)}` : "—"} />
      </div>

      <Card className="mt-3">
        <CardTitle>Sugestão para a próxima sessão</CardTitle>
        <p className="text-sm leading-6 text-muted">{sug.text}</p>
        <p className="mt-1 text-[11px] text-subtle">Dupla progressão conservadora. Nada é alterado sem sua confirmação no registro do treino.</p>
      </Card>

      <Card className="mt-3">
        <CardTitle
          action={
            <Segmented
              value={metric}
              onChange={setMetric}
              options={[
                { value: "e1rm", label: "1RM est." },
                { value: "top", label: "Carga" },
                { value: "volume", label: "Volume" },
              ]}
              className="w-56"
            />
          }
        >
          Evolução
        </CardTitle>
        <SimpleLine data={data} unit={u.weight} digits={metric === "volume" ? 0 : 1} name={metric === "e1rm" ? "1RM estimado" : metric === "top" ? "Maior carga" : "Volume"} />
      </Card>

      <SectionTitle>Histórico de sessões</SectionTitle>
      {hist.length === 0 ? (
        <EmptyState title="Ainda não registrado em nenhum treino." />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {[...hist].reverse().map((h) => (
            <div key={h.sessionId} className="px-4 py-3">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{formatDate(h.date, { withYear: true, withWeekday: true })}</span>
                {pr.bestE1rm?.date === h.date && <Badge tone="yellow">PR</Badge>}
              </div>
              <p className="tabular mt-1 text-xs text-muted">
                {h.sets
                  .sort((a, b) => a.set_number - b.set_number)
                  .map((s) => `${s.is_warmup ? "A: " : ""}${s.weight_kg !== null ? fmtNum(kgTo(Number(s.weight_kg), u.weight)) : "—"}×${s.reps ?? "—"}${s.rpe ? ` @${s.rpe}` : ""}${s.rir !== null ? ` RIR${s.rir}` : ""}`)
                  .join("  ·  ")}
              </p>
            </div>
          ))}
        </Card>
      )}
      {ex.notes && <p className="mt-3 text-xs text-muted">Notas: {ex.notes}</p>}
      {editSheet}
    </div>
  );
}

function ExerciseForm({ open, ex, onClose, ds }: { open: boolean; ex?: Exercise | null; onClose: () => void; ds: Dataset }) {
  const m = useMutate();
  const router = useRouter();
  const groups = [...new Set(ds.exercises.map((e) => e.muscle_group).filter(Boolean))] as string[];
  const fields: FieldDef[] = [
    { name: "name", label: "Nome", type: "text", required: true },
    { name: "muscle_group", label: "Grupo muscular", type: "text", list: groups, half: true },
    { name: "equipment", label: "Equipamento", type: "text", list: ["Máquina", "Polia", "Barra", "Halteres", "Peso corporal", "Kettlebell", "Elástico"], half: true },
    { name: "notes", label: "Notas (ajustes da máquina, execução...)", type: "textarea", help: "Cole aqui o link de um vídeo (YouTube, Instagram...) para usá-lo como vídeo de exemplo. Sem link, o botão Vídeo abre uma busca no YouTube." },
    { name: "archived", label: "Arquivado", type: "toggle", help: "Arquivar mantém o histórico e esconde o exercício das listas." },
  ];
  const used = ex ? ds.sets.some((s) => s.exercise_id === ex.id) : false;
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={ex ? "Editar exercício" : "Novo exercício"}
      fields={fields}
      initial={ex ? { name: ex.name, muscle_group: ex.muscle_group, equipment: ex.equipment, notes: ex.notes, archived: ex.archived } : { name: "", muscle_group: "", equipment: "", notes: "", archived: false }}
      intro={used ? <p className="flex items-center gap-1.5 text-xs text-muted"><Archive className="h-3.5 w-3.5" /> Este exercício tem histórico: para removê-lo das listas, arquive-o.</p> : undefined}
      onSubmit={async (v) => {
        const payload = { name: v.name as string, muscle_group: (v.muscle_group as string) || null, equipment: (v.equipment as string) || null, notes: (v.notes as string) || null, archived: Boolean(v.archived) };
        if (ex) await m.update("exercises", ex.id, payload);
        else await m.insert("exercises", payload);
      }}
      onDelete={
        ex && !used
          ? async () => {
              await m.remove("exercises", ex.id);
              router.push("/strength/exercises");
            }
          : undefined
      }
    />
  );
}
