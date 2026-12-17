"use client";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Pencil, PlayCircle, Plus, Repeat, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { ExercisePicker } from "@/components/exercise-picker";
import { PageHeader } from "@/components/layout/page-header";
import { FormSheet, type FieldDef } from "@/components/ui/form";
import { Sheet, useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, EmptyState, ErrorState, InfoNote, PageLoading } from "@/components/ui/primitives";
import { friendlyError } from "@/lib/data/fetch";
import { DATASET_KEY, useDataset, useMutate } from "@/lib/data/hooks";
import { WEEKDAYS_LONG } from "@/lib/dates";
import { BASIC_STRENGTH_ROUTINE, BLOCK_NOTES, applyRoutine, exerciseVideo } from "@/lib/routines";
import { getSupabase } from "@/lib/supabase/client";
import type { TemplateExercise, WorkoutTemplate } from "@/lib/types";

export default function RoutinePage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const m = useMutate();
  const { toast, confirm } = useUi();
  const [tplSheet, setTplSheet] = useState<{ open: boolean; tpl?: WorkoutTemplate | null }>({ open: false });
  const [teSheet, setTeSheet] = useState<{ open: boolean; te?: TemplateExercise | null }>({ open: false });
  const [picker, setPicker] = useState<{ open: boolean; templateId?: string; replace?: TemplateExercise }>({ open: false });
  const [applyOpen, setApplyOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const qc = useQueryClient();

  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;

  const exById = new Map(ds.exercises.map((e) => [e.id, e]));
  const templates = [...ds.templates].sort((a, b) => (a.weekday === null ? 9 : (a.weekday + 6) % 7) - (b.weekday === null ? 9 : (b.weekday + 6) % 7) || a.position - b.position);
  const items = (tid: string) => ds.templateExercises.filter((te) => te.template_id === tid).sort((a, b) => a.position - b.position);
  const weeklySets = templates.filter((t) => t.active).reduce((s, t) => s + items(t.id).reduce((a, te) => a + te.sets, 0), 0);

  const move = async (tid: string, idx: number, dir: -1 | 1) => {
    const list = items(tid);
    const a = list[idx];
    const b = list[idx + dir];
    if (!a || !b) return;
    try {
      // normaliza posições e troca as duas
      await Promise.all(list.map((te, i) => (te.position !== i ? m.update("template_exercises", te.id, { position: i }) : null)));
      await m.update("template_exercises", a.id, { position: idx + dir });
      await m.update("template_exercises", b.id, { position: idx });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  return (
    <div>
      <PageHeader
        title="Rotina semanal"
        subtitle="Proposta inicial — ajuste dias, exercícios, séries e repetições."
        back="/strength"
        action={
          <Button size="sm" onClick={() => setTplSheet({ open: true, tpl: null })}>
            <Plus className="h-4 w-4" /> Treino
          </Button>
        }
      />
      <div className="mb-4">
        <InfoNote>
          Total planejado: <strong className="text-fg">{weeklySets} séries/semana</strong> em {templates.filter((t) => t.active).length} treinos ativos. Somado aos 2 treinos de jiu-jitsu por dia (Seg–Qui), prefira progredir carga/qualidade antes de adicionar volume.
        </InfoNote>
      </div>

      {!templates.some((t) => t.name === BASIC_STRENGTH_ROUTINE[0].name) && (
        <Card className="mb-4 flex items-center gap-3 border-accent/30">
          <Sparkles className="h-5 w-5 shrink-0 text-accent" />
          <div className="flex-1">
            <p className="text-sm font-semibold">Rotina Força Básica para Lutadores</p>
            <p className="text-xs text-muted">Terra, agachamento, barra, remadas, supino e core · Sex, Sáb e Dom · PSE máx. 8</p>
          </div>
          <Button size="sm" onClick={() => setApplyOpen(true)}>
            Ver e aplicar
          </Button>
        </Card>
      )}

      {templates.length === 0 && <EmptyState title="Nenhum treino na rotina" action={<Button size="sm" onClick={() => setTplSheet({ open: true, tpl: null })}>Criar treino</Button>} />}

      <div className="space-y-3">
        {templates.map((tpl) => (
          <Card key={tpl.id}>
            <div className="mb-2 flex items-start justify-between">
              <div>
                <p className="font-semibold">
                  {tpl.name} {!tpl.active && <Badge>inativo</Badge>}
                </p>
                <p className="text-xs text-muted">{tpl.weekday !== null ? WEEKDAYS_LONG[tpl.weekday] : "Sem dia fixo"}</p>
                {tpl.notes && <p className="mt-1 text-[11px] leading-4 text-subtle">{tpl.notes.replace(BLOCK_NOTES, "").trim()}</p>}
              </div>
              <Button size="sm" variant="ghost" onClick={() => setTplSheet({ open: true, tpl })}>
                <Pencil className="h-3.5 w-3.5" /> Editar
              </Button>
            </div>
            <div className="divide-y divide-line/60">
              {items(tpl.id).map((te, i, arr) => (
                <div key={te.id} className="flex items-center gap-2 py-2">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setTeSheet({ open: true, te })}>
                    <p className="truncate text-sm">{exById.get(te.exercise_id)?.name ?? "—"}</p>
                    <p className="text-xs text-muted">
                      {te.sets} × {te.rep_min ?? "?"}–{te.rep_max ?? "?"}
                      {te.rest_seconds ? ` · ${te.rest_seconds}s descanso` : ""}
                    </p>
                    {te.notes && <p className="truncate text-[11px] text-subtle">{te.notes}</p>}
                  </button>
                  <a
                    href={exerciseVideo(exById.get(te.exercise_id))?.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 text-accent"
                    aria-label={`Vídeo de exemplo: ${exById.get(te.exercise_id)?.name ?? ""}`}
                  >
                    <PlayCircle className="h-4 w-4" />
                  </a>
                  <button disabled={i === 0} onClick={() => move(tpl.id, i, -1)} className="p-1.5 text-subtle disabled:opacity-30" aria-label="Subir">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button disabled={i === arr.length - 1} onClick={() => move(tpl.id, i, 1)} className="p-1.5 text-subtle disabled:opacity-30" aria-label="Descer">
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button onClick={() => setPicker({ open: true, templateId: tpl.id, replace: te })} className="p-1.5 text-subtle" aria-label="Substituir exercício">
                    <Repeat className="h-4 w-4" />
                  </button>
                  <button
                    onClick={async () => {
                      if (!(await confirm({ title: "Remover da rotina?", message: "O histórico do exercício é mantido.", confirmLabel: "Remover", danger: true }))) return;
                      try {
                        await m.remove("template_exercises", te.id);
                        toast("Removido da rotina");
                      } catch (e) {
                        toast(e instanceof Error ? e.message : "Erro", "error");
                      }
                    }}
                    className="p-1.5 text-subtle hover:text-danger"
                    aria-label="Remover"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => setPicker({ open: true, templateId: tpl.id })}>
              <Plus className="h-3.5 w-3.5" /> Exercício
            </Button>
          </Card>
        ))}
      </div>

      <Sheet
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Força Básica para Lutadores"
        wide
        footer={
          <Button
            className="w-full"
            loading={applying}
            onClick={async () => {
              if (!(await confirm({ title: "Substituir a rotina atual?", message: "Os treinos da rotina atual serão trocados por estes 4. Seu histórico de treinos e cargas é mantido.", confirmLabel: "Aplicar rotina" }))) return;
              setApplying(true);
              try {
                await applyRoutine(getSupabase(), BASIC_STRENGTH_ROUTINE, ds.exercises);
                await qc.invalidateQueries({ queryKey: DATASET_KEY });
                await qc.invalidateQueries({ queryKey: ["table", "audit_log"] });
                toast("Rotina aplicada");
                setApplyOpen(false);
              } catch (e) {
                toast(friendlyError(e), "error");
              } finally {
                setApplying(false);
              }
            }}
          >
            Aplicar esta rotina
          </Button>
        }
      >
        <p className="mb-3 text-xs leading-5 text-muted">{BLOCK_NOTES}</p>
        <div className="space-y-3">
          {BASIC_STRENGTH_ROUTINE.map((d) => (
            <Card key={d.name} className="p-3">
              <p className="text-sm font-semibold">
                {d.name} <span className="font-normal text-muted">· {WEEKDAYS_LONG[d.weekday]}</span>
              </p>
              <ul className="mt-2 space-y-1.5">
                {d.items.map((it) => (
                  <li key={it.name} className="flex items-start justify-between gap-2 text-xs">
                    <span>
                      <span className="text-fg">{it.name}</span>
                      <span className="block text-subtle">{it.notes}</span>
                    </span>
                    <span className="tabular shrink-0 text-muted">
                      {it.sets} × {it.repMin}–{it.repMax}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      </Sheet>

      <TemplateForm open={tplSheet.open} tpl={tplSheet.tpl} onClose={() => setTplSheet({ open: false })} />
      <TemplateExerciseForm open={teSheet.open} te={teSheet.te} name={teSheet.te ? exById.get(teSheet.te.exercise_id)?.name : ""} onClose={() => setTeSheet({ open: false })} />
      <ExercisePicker
        open={picker.open}
        exercises={ds.exercises}
        onClose={() => setPicker({ open: false })}
        onPick={async (ex) => {
          try {
            if (picker.replace) {
              await m.update("template_exercises", picker.replace.id, { exercise_id: ex.id });
              toast(`Substituído por ${ex.name}`);
            } else if (picker.templateId) {
              await m.insert("template_exercises", { template_id: picker.templateId, exercise_id: ex.id, position: items(picker.templateId).length, sets: 3, rep_min: 8, rep_max: 12, rest_seconds: 90, notes: null });
              toast(`${ex.name} adicionado`);
            }
          } catch (e) {
            toast(e instanceof Error ? e.message : "Erro", "error");
          }
          setPicker({ open: false });
        }}
      />
    </div>
  );
}

function TemplateForm({ open, tpl, onClose }: { open: boolean; tpl?: WorkoutTemplate | null; onClose: () => void }) {
  const m = useMutate();
  const fields: FieldDef[] = [
    { name: "name", label: "Nome", type: "text", required: true, placeholder: "ex.: Upper A" },
    { name: "weekday", label: "Dia da semana", type: "select", options: WEEKDAYS_LONG.map((d, i) => ({ value: String(i), label: d })) },
    { name: "notes", label: "Notas", type: "textarea" },
    { name: "active", label: "Ativo", type: "toggle", help: "Treinos inativos não contam na adesão nem aparecem como programados." },
  ];
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={tpl ? "Editar treino" : "Novo treino"}
      fields={fields}
      initial={tpl ? { name: tpl.name, weekday: tpl.weekday?.toString() ?? "", notes: tpl.notes, active: tpl.active } : { name: "", weekday: "", notes: "", active: true }}
      onSubmit={async (v) => {
        const payload = { name: v.name as string, weekday: v.weekday === null ? null : Number(v.weekday), position: v.weekday === null ? 9 : Number(v.weekday), notes: (v.notes as string) || null, active: Boolean(v.active) };
        if (tpl) await m.update("workout_templates", tpl.id, payload);
        else await m.insert("workout_templates", payload);
      }}
      onDelete={tpl ? () => m.remove("workout_templates", tpl.id) : undefined}
    />
  );
}

function TemplateExerciseForm({ open, te, name, onClose }: { open: boolean; te?: TemplateExercise | null; name?: string; onClose: () => void }) {
  const m = useMutate();
  const fields: FieldDef[] = [
    { name: "sets", label: "Séries", type: "number", required: true, min: 1, max: 20, step: 1 },
    { name: "rep_min", label: "Reps mín.", type: "number", min: 1, max: 100, step: 1, half: true },
    { name: "rep_max", label: "Reps máx.", type: "number", min: 1, max: 100, step: 1, half: true },
    { name: "rest_seconds", label: "Descanso", type: "number", min: 0, max: 900, step: 15, unit: "s" },
    { name: "notes", label: "Notas", type: "textarea" },
  ];
  if (!te) return null;
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={name ?? "Exercício"}
      fields={fields}
      initial={{ sets: te.sets, rep_min: te.rep_min, rep_max: te.rep_max, rest_seconds: te.rest_seconds, notes: te.notes }}
      onSubmit={async (v) => {
        if (v.rep_min !== null && v.rep_max !== null && Number(v.rep_min) > Number(v.rep_max)) throw new Error("Reps mín. não pode ser maior que reps máx.");
        await m.update("template_exercises", te.id, { sets: Number(v.sets), rep_min: v.rep_min as number | null, rep_max: v.rep_max as number | null, rest_seconds: v.rest_seconds as number | null, notes: (v.notes as string) || null });
      }}
      onDelete={() => m.remove("template_exercises", te.id)}
    />
  );
}
