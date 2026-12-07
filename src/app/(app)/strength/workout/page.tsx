"use client";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Check, History, Lightbulb, MoreHorizontal, PlayCircle, Plus, Repeat, Timer, Trash2, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ExercisePicker } from "@/components/exercise-picker";
import { PageHeader } from "@/components/layout/page-header";
import { Input, Label, Textarea } from "@/components/ui/form";
import { useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, ErrorState, InfoNote, PageLoading, cn } from "@/components/ui/primitives";
import type { Dataset } from "@/lib/analytics/dataset";
import { assessRecovery } from "@/lib/analytics/recovery";
import { exerciseHistory, loadEntries, loadSummary, suggestProgression, type ExerciseSession } from "@/lib/analytics/training";
import { friendlyError } from "@/lib/data/fetch";
import { DATASET_KEY, useDataset, useUnits } from "@/lib/data/hooks";
import { formatDate, today } from "@/lib/dates";
import { exerciseVideo } from "@/lib/routines";
import { getSupabase } from "@/lib/supabase/client";
import type { TemplateExercise, WorkoutSet } from "@/lib/types";
import { fmtNum, kgTo, round, toKg, type UnitPrefs } from "@/lib/units";

type SetRow = { key: string; id?: string; reps: string; weight: string; rpe: string; rir: string; rest: string; is_warmup: boolean; notes: string };
type Block = { key: string; exercise_id: string; plan: Pick<TemplateExercise, "sets" | "rep_min" | "rep_max" | "rest_seconds"> | null; note?: string; substitutedFrom?: string; sets: SetRow[] };

const k = () => Math.random().toString(36).slice(2);
const emptySet = (weight = ""): SetRow => ({ key: k(), reps: "", weight, rpe: "", rir: "", rest: "", is_warmup: false, notes: "" });

export default function WorkoutPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <WorkoutLoader />
    </Suspense>
  );
}

function WorkoutLoader() {
  const params = useSearchParams();
  const { data: ds, isLoading, error, refetch } = useDataset();
  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;
  const id = params.get("id");
  const templateId = params.get("template");
  return <WorkoutEditor key={`${id}-${templateId}`} ds={ds} sessionId={id} templateId={templateId} />;
}

function lastHistory(ds: Dataset, exerciseId: string, excludeSession?: string | null): ExerciseSession | undefined {
  const h = exerciseHistory(exerciseId, ds.sets, ds.sessions).filter((x) => x.sessionId !== excludeSession);
  return h[h.length - 1];
}

function displayW(kg: number | null, u: UnitPrefs): string {
  return kg === null || kg === undefined ? "" : String(round(kgTo(Number(kg), u.weight), 1));
}

function WorkoutEditor({ ds, sessionId, templateId }: { ds: Dataset; sessionId: string | null; templateId: string | null }) {
  const u = useUnits();
  const router = useRouter();
  const qc = useQueryClient();
  const { toast, confirm } = useUi();
  const existing = sessionId ? ds.sessions.find((s) => s.id === sessionId) : undefined;
  const template = templateId ? ds.templates.find((t) => t.id === templateId) : existing?.template_id ? ds.templates.find((t) => t.id === existing.template_id) : undefined;
  const exById = useMemo(() => new Map(ds.exercises.map((e) => [e.id, e])), [ds.exercises]);
  const recovery = useMemo(() => assessRecovery(ds.recovery, ds.profile, loadSummary(loadEntries(ds.sessions, ds.fights, ds.cardio)), ds.fights).status, [ds]);

  const [name, setName] = useState(existing?.name ?? template?.name ?? "Treino livre");
  const [date, setDate] = useState(existing?.performed_on ?? today());
  const [duration, setDuration] = useState(existing?.duration_min ? String(existing.duration_min) : "");
  const [rpe, setRpe] = useState(existing?.session_rpe ? String(existing.session_rpe) : "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [startedAt] = useState(() => Date.now());
  const [blocks, setBlocks] = useState<Block[]>(() => {
    if (existing) {
      const sets = ds.sets.filter((s) => s.session_id === existing.id).sort((a, b) => a.created_at.localeCompare(b.created_at) || a.set_number - b.set_number);
      const order: string[] = [];
      sets.forEach((s) => !order.includes(s.exercise_id) && order.push(s.exercise_id));
      const plans = template ? ds.templateExercises.filter((te) => te.template_id === template.id) : [];
      return order.map((exId) => ({
        key: k(),
        exercise_id: exId,
        plan: plans.find((p) => p.exercise_id === exId) ?? null,
        sets: sets
          .filter((s) => s.exercise_id === exId)
          .sort((a, b) => a.set_number - b.set_number)
          .map((s) => ({
            key: k(),
            id: s.id,
            reps: s.reps?.toString() ?? "",
            weight: displayW(s.weight_kg, u),
            rpe: s.rpe?.toString() ?? "",
            rir: s.rir?.toString() ?? "",
            rest: s.rest_seconds?.toString() ?? "",
            is_warmup: s.is_warmup,
            notes: s.notes ?? "",
          })),
      }));
    }
    if (template) {
      return ds.templateExercises
        .filter((te) => te.template_id === template.id)
        .sort((a, b) => a.position - b.position)
        .map((te) => {
          const last = lastHistory(ds, te.exercise_id);
          const w = last?.topWeight ?? null;
          return { key: k(), exercise_id: te.exercise_id, plan: te, note: te.notes ?? undefined, sets: Array.from({ length: te.sets }, () => emptySet(displayW(w, u))) };
        });
    }
    return [];
  });
  const [picker, setPicker] = useState<{ open: boolean; replaceKey?: string }>({ open: false });
  const [busy, setBusy] = useState(false);
  const [timer, setTimer] = useState<{ end: number; total: number } | null>(null);

  const updateSet = (bk: string, sk: string, patch: Partial<SetRow>) =>
    setBlocks((bs) => bs.map((b) => (b.key !== bk ? b : { ...b, sets: b.sets.map((s) => (s.key === sk ? { ...s, ...patch } : s)) })));

  const startRest = (seconds: number) => setTimer({ end: Date.now() + seconds * 1000, total: seconds });

  const save = async () => {
    if (!name.trim()) return toast("Dê um nome ao treino.", "error");
    const valid = blocks.flatMap((b) => b.sets.filter((s) => s.reps !== "" || s.weight !== "").map((s) => ({ b, s })));
    for (const { s } of valid) {
      const r = Number(s.reps);
      if (s.reps !== "" && (!Number.isInteger(r) || r < 0 || r > 200)) return toast("Repetições inválidas (0–200).", "error");
      if (s.weight !== "" && (Number.isNaN(Number(s.weight)) || Number(s.weight) < 0)) return toast("Carga inválida.", "error");
      if (s.rpe !== "" && (Number(s.rpe) < 1 || Number(s.rpe) > 10)) return toast("RPE deve estar entre 1 e 10.", "error");
      if (s.rir !== "" && (Number(s.rir) < 0 || Number(s.rir) > 10)) return toast("RIR deve estar entre 0 e 10.", "error");
    }
    if (!valid.length) return toast("Registre ao menos uma série com repetições ou carga.", "error");
    const durationVal = duration ? Number(duration) : null;
    if (durationVal !== null && (durationVal < 1 || durationVal > 600)) return toast("Duração inválida.", "error");
    if (rpe && (Number(rpe) < 1 || Number(rpe) > 10)) return toast("RPE da sessão deve ser 1–10.", "error");

    setBusy(true);
    const sb = getSupabase();
    try {
      const sessionPayload = {
        name: name.trim(),
        performed_on: date,
        duration_min: durationVal,
        session_rpe: rpe ? Number(rpe) : null,
        notes: notes.trim() || null,
        template_id: template?.id ?? existing?.template_id ?? null,
      };
      let sid = existing?.id;
      if (sid) {
        const { error } = await sb.from("workout_sessions").update(sessionPayload).eq("id", sid);
        if (error) throw error;
      } else {
        const { data, error } = await sb.from("workout_sessions").insert(sessionPayload).select().single();
        if (error) throw error;
        sid = data.id as string;
      }
      const rows = blocks.flatMap((b) =>
        b.sets
          .filter((s) => s.reps !== "" || s.weight !== "")
          .map((s, i) => ({
            id: s.id,
            session_id: sid!,
            exercise_id: b.exercise_id,
            set_number: i + 1,
            reps: s.reps === "" ? null : Number(s.reps),
            weight_kg: s.weight === "" ? null : round(toKg(Number(s.weight), u.weight), 2),
            rpe: s.rpe === "" ? null : Number(s.rpe),
            rir: s.rir === "" ? null : Number(s.rir),
            rest_seconds: s.rest === "" ? null : Number(s.rest),
            is_warmup: s.is_warmup,
            notes: s.notes.trim() || null,
          })),
      );
      const keepIds = new Set(rows.filter((r) => r.id).map((r) => r.id));
      const removed = existing ? ds.sets.filter((s) => s.session_id === existing.id && !keepIds.has(s.id)).map((s) => s.id) : [];
      if (removed.length) {
        const { error } = await sb.from("workout_sets").delete().in("id", removed);
        if (error) throw error;
      }
      const originals = new Map(ds.sets.map((s) => [s.id, s]));
      for (const r of rows.filter((r) => r.id)) {
        const o = originals.get(r.id!) as WorkoutSet;
        const changed = (["exercise_id", "set_number", "reps", "weight_kg", "rpe", "rir", "rest_seconds", "is_warmup", "notes"] as const).some((f) => (o[f] ?? null) != (r[f] ?? null));
        if (changed) {
          const { id, ...rest } = r;
          const { error } = await sb.from("workout_sets").update(rest).eq("id", id!);
          if (error) throw error;
        }
      }
      const inserts = rows.filter((r) => !r.id).map((r) => {
        const rest = { ...r };
        delete rest.id;
        return rest;
      });
      if (inserts.length) {
        const { error } = await sb.from("workout_sets").insert(inserts);
        if (error) throw error;
      }
      await qc.invalidateQueries({ queryKey: DATASET_KEY });
      toast(existing ? "Treino atualizado" : "Treino salvo");
      router.push("/strength");
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const del = async () => {
    if (!existing) return;
    if (!(await confirm({ title: "Excluir treino?", message: "Todas as séries desta sessão serão removidas.", confirmLabel: "Excluir", danger: true }))) return;
    const { error } = await getSupabase().from("workout_sessions").delete().eq("id", existing.id);
    if (error) return toast(friendlyError(error), "error");
    await qc.invalidateQueries({ queryKey: DATASET_KEY });
    toast("Treino excluído");
    router.push("/strength");
  };

  const fillDuration = () => setDuration(String(Math.max(1, Math.round((Date.now() - startedAt) / 60000))));

  return (
    <div className="pb-40 lg:pb-24">
      <PageHeader title={existing ? "Editar treino" : name} subtitle={existing ? formatDate(existing.performed_on, { withYear: true, withWeekday: true }) : template ? "Treino da rotina" : "Treino livre"} back="/strength" />

      {recovery === "red" && (
        <div className="mb-3">
          <InfoNote tone="red">Recuperação em vermelho. Considere manter cargas e reduzir séries hoje.</InfoNote>
        </div>
      )}

      {template?.notes && !existing && (
        <div className="mb-3">
          <InfoNote>{template.notes}</InfoNote>
        </div>
      )}

      <Card className="mb-4 grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <Label htmlFor="w-name">Nome</Label>
          <Input id="w-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="w-date">Data</Label>
          <Input id="w-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="w-dur">Duração (min)</Label>
          <div className="flex gap-1">
            <Input id="w-dur" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value.replace(/\D/g, ""))} />
            {!existing && (
              <Button type="button" variant="secondary" size="icon" onClick={fillDuration} title="Usar tempo desde que abriu o treino">
                <Timer className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="space-y-3">
        {blocks.map((b, bi) => {
          const ex = exById.get(b.exercise_id);
          const last = lastHistory(ds, b.exercise_id, existing?.id);
          const sug = suggestProgression(last, b.plan ?? undefined, recovery);
          return (
            <Card key={b.key} className="p-3">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{ex?.name ?? "Exercício removido"}</p>
                  <p className="text-xs text-muted">
                    {[ex?.muscle_group, ex?.equipment].filter(Boolean).join(" · ")}
                    {b.plan && ` · Meta ${b.plan.sets}×${b.plan.rep_min ?? "?"}–${b.plan.rep_max ?? "?"}`}
                  </p>
                  {b.note && <p className="mt-0.5 text-[11px] text-subtle">{b.note}</p>}
                  {b.substitutedFrom && <Badge tone="blue" className="mt-1">Substitui {exById.get(b.substitutedFrom)?.name}</Badge>}
                  {ex && (
                    <a
                      href={exerciseVideo(ex)?.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent"
                    >
                      <PlayCircle className="h-3.5 w-3.5" /> Vídeo de execução
                    </a>
                  )}
                </div>
                <BlockMenu
                  first={bi === 0}
                  last={bi === blocks.length - 1}
                  onUp={() => setBlocks((bs) => swap(bs, bi, bi - 1))}
                  onDown={() => setBlocks((bs) => swap(bs, bi, bi + 1))}
                  onReplace={() => setPicker({ open: true, replaceKey: b.key })}
                  onRemove={() => setBlocks((bs) => bs.filter((x) => x.key !== b.key))}
                />
              </div>

              {last && (
                <p className="mb-2 flex items-center gap-1.5 text-[11px] text-subtle">
                  <History className="h-3.5 w-3.5" /> Última ({formatDate(last.date)}):{" "}
                  {last.workingSets.map((s) => `${s.weight_kg !== null ? fmtNum(kgTo(Number(s.weight_kg), u.weight)) : "—"}×${s.reps ?? "—"}`).join(", ")}
                </p>
              )}
              {sug.kind !== "none" && !existing && (
                <div className="mb-2 flex items-start gap-2 rounded-xl bg-surface-2 p-2.5 text-xs">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                  <span className="flex-1 leading-5 text-muted">{sug.text}</span>
                  {sug.suggestedWeight !== null && sug.kind !== "increase_reps" && (
                    <button
                      className="shrink-0 rounded-lg bg-surface-3 px-2 py-1 font-medium text-fg"
                      onClick={() =>
                        setBlocks((bs) =>
                          bs.map((x) => (x.key !== b.key ? x : { ...x, sets: x.sets.map((s) => (s.is_warmup ? s : { ...s, weight: displayW(sug.suggestedWeight, u) })) })),
                        )
                      }
                    >
                      Aplicar
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-[1.5rem_1fr_1fr_3.2rem_3.2rem_2rem] items-center gap-1.5 text-[10px] uppercase tracking-wide text-subtle">
                <span>#</span>
                <span>Carga ({u.weight})</span>
                <span>Reps</span>
                <span>RPE</span>
                <span>RIR</span>
                <span />
              </div>
              {b.sets.map((s, si) => (
                <div key={s.key} className="mt-1.5">
                  <div className="grid grid-cols-[1.5rem_1fr_1fr_3.2rem_3.2rem_2rem] items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateSet(b.key, s.key, { is_warmup: !s.is_warmup })}
                      title="Marcar como aquecimento"
                      className={cn("text-center text-xs font-semibold", s.is_warmup ? "text-warn" : "text-muted")}
                    >
                      {s.is_warmup ? "A" : si + 1 - b.sets.slice(0, si).filter((x) => x.is_warmup).length}
                    </button>
                    <Input inputMode="decimal" className="h-10 px-2 text-center" value={s.weight} onChange={(e) => updateSet(b.key, s.key, { weight: e.target.value.replace(",", ".") })} aria-label="Carga" />
                    <Input
                      inputMode="numeric"
                      className="h-10 px-2 text-center"
                      placeholder={b.plan ? `${b.plan.rep_min ?? ""}–${b.plan.rep_max ?? ""}` : ""}
                      value={s.reps}
                      onChange={(e) => updateSet(b.key, s.key, { reps: e.target.value.replace(/\D/g, "") })}
                      aria-label="Repetições"
                    />
                    <Input inputMode="decimal" className="h-10 px-1 text-center" value={s.rpe} onChange={(e) => updateSet(b.key, s.key, { rpe: e.target.value.replace(",", ".") })} aria-label="RPE" />
                    <Input inputMode="numeric" className="h-10 px-1 text-center" value={s.rir} onChange={(e) => updateSet(b.key, s.key, { rir: e.target.value.replace(/\D/g, "") })} aria-label="RIR" />
                    <button
                      type="button"
                      onClick={() => setBlocks((bs) => bs.map((x) => (x.key !== b.key ? x : { ...x, sets: x.sets.filter((y) => y.key !== s.key) })))}
                      className="flex h-10 items-center justify-center text-subtle hover:text-danger"
                      aria-label="Remover série"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              <div className="mt-2 flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setBlocks((bs) => bs.map((x) => (x.key !== b.key ? x : { ...x, sets: [...x.sets, emptySet(x.sets[x.sets.length - 1]?.weight ?? "")] })))}
                >
                  <Plus className="h-3.5 w-3.5" /> Série
                </Button>
                <Button variant="ghost" size="sm" onClick={() => startRest(b.plan?.rest_seconds ?? 90)}>
                  <Timer className="h-3.5 w-3.5" /> Descanso {b.plan?.rest_seconds ?? 90}s
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Button variant="outline" className="mt-3 w-full" onClick={() => setPicker({ open: true })}>
        <Plus className="h-4 w-4" /> Adicionar exercício
      </Button>

      <Card className="mt-4 space-y-3">
        <div>
          <Label htmlFor="w-rpe">Esforço da sessão (RPE 1–10)</Label>
          <Input id="w-rpe" inputMode="decimal" value={rpe} onChange={(e) => setRpe(e.target.value.replace(",", "."))} placeholder="ex.: 7" />
          <p className="mt-1 text-[11px] text-subtle">Usado no cálculo da carga total de treino (duração × esforço) junto com as lutas.</p>
        </div>
        <div>
          <Label htmlFor="w-notes">Observações</Label>
          <Textarea id="w-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Sensações, dores, técnica..." />
        </div>
      </Card>

      <p className="mt-3 text-[11px] text-subtle">Séries sem carga e sem repetições não são salvas. Toque no número da série para marcá-la como aquecimento (A). Cargas nunca são aumentadas automaticamente.</p>

      <div className="fixed inset-x-0 bottom-[calc(3.6rem+env(safe-area-inset-bottom))] z-40 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur-xl lg:bottom-0 lg:left-64">
        <div className="mx-auto flex max-w-3xl gap-2">
          {existing && (
            <Button variant="danger" onClick={del} aria-label="Excluir treino">
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button className="flex-1" size="lg" onClick={save} loading={busy}>
            <Check className="h-5 w-5" /> {existing ? "Salvar alterações" : "Finalizar treino"}
          </Button>
        </div>
      </div>

      {timer && <RestTimer timer={timer} onDone={() => setTimer(null)} />}

      <ExercisePicker
        open={picker.open}
        exercises={ds.exercises}
        onClose={() => setPicker({ open: false })}
        onPick={(ex) => {
          if (picker.replaceKey) {
            setBlocks((bs) => bs.map((b) => (b.key !== picker.replaceKey ? b : { ...b, substitutedFrom: b.substitutedFrom ?? b.exercise_id, exercise_id: ex.id, note: undefined, sets: b.sets.map((s) => ({ ...s, weight: "" })) })));
          } else {
            const last = lastHistory(ds, ex.id);
            setBlocks((bs) => [...bs, { key: k(), exercise_id: ex.id, plan: null, sets: [emptySet(displayW(last?.topWeight ?? null, u)), emptySet(displayW(last?.topWeight ?? null, u)), emptySet(displayW(last?.topWeight ?? null, u))] }]);
          }
          setPicker({ open: false });
        }}
      />
    </div>
  );
}

function swap<T>(arr: T[], i: number, j: number): T[] {
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
}

function BlockMenu({ first, last, onUp, onDown, onReplace, onRemove }: { first: boolean; last: boolean; onUp: () => void; onDown: () => void; onReplace: () => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label="Opções do exercício">
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-xl border border-line bg-surface-2 text-sm shadow-xl">
            {[
              { icon: Repeat, label: "Substituir", fn: onReplace, show: true },
              { icon: ArrowUp, label: "Mover para cima", fn: onUp, show: !first },
              { icon: ArrowDown, label: "Mover para baixo", fn: onDown, show: !last },
              { icon: Trash2, label: "Remover", fn: onRemove, show: true },
            ]
              .filter((x) => x.show)
              .map((x) => (
                <button
                  key={x.label}
                  onClick={() => {
                    setOpen(false);
                    x.fn();
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-surface-3"
                >
                  <x.icon className="h-4 w-4 text-muted" /> {x.label}
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  );
}

function RestTimer({ timer, onDone }: { timer: { end: number; total: number }; onDone: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const notified = useRef(false);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.ceil((timer.end - now) / 1000));
  useEffect(() => {
    if (left === 0 && !notified.current) {
      notified.current = true;
      try {
        navigator.vibrate?.([200, 100, 200]);
      } catch {}
    }
  }, [left]);
  return (
    <div className="fixed inset-x-4 bottom-40 z-40 mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-line bg-surface-2/95 px-4 py-3 shadow-2xl backdrop-blur lg:bottom-6">
      <Timer className={cn("h-5 w-5", left === 0 ? "text-accent" : "text-muted")} />
      <div className="flex-1">
        <p className="tabular text-lg font-semibold">{left === 0 ? "Descanso concluído" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}</p>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-3">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${(1 - left / timer.total) * 100}%` }} />
        </div>
      </div>
      <button onClick={onDone} className="text-muted hover:text-fg" aria-label="Fechar cronômetro">
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}
