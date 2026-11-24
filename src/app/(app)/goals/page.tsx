"use client";
import { CheckCircle2, ChevronDown, Plus, Target } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { FormSheet, type FieldDef } from "@/components/ui/form";
import { useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, EmptyState, ErrorState, InfoNote, PageLoading, ProgressBar, SectionTitle, Segmented } from "@/components/ui/primitives";
import type { Dataset } from "@/lib/analytics/dataset";
import { autoGoalValue, goalProgress, goalTimeElapsed, isGoalReached } from "@/lib/analytics/goals";
import { useDataset, useMutate } from "@/lib/data/hooks";
import { addDays, diffDays, formatDate, today } from "@/lib/dates";
import { GOAL_METRICS, GOAL_STATUS_LABELS, HORIZON_DAYS, HORIZON_LABELS } from "@/lib/labels";
import type { Goal, GoalStatus } from "@/lib/types";
import { fmtNum } from "@/lib/units";

const STATUS_TONE: Record<GoalStatus, "green" | "yellow" | "red" | "neutral" | "blue"> = { active: "blue", achieved: "green", paused: "neutral", missed: "red", cancelled: "neutral" };

export default function GoalsPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const [filter, setFilter] = useState<"active" | "done" | "all">("active");
  const [sheet, setSheet] = useState<{ open: boolean; goal?: Goal | null }>({ open: false });
  const [update, setUpdate] = useState<Goal | null>(null);

  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;

  const goals = ds.goals
    .filter((g) => (filter === "all" ? true : filter === "active" ? g.status === "active" || g.status === "paused" : ["achieved", "missed", "cancelled"].includes(g.status)))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const primary = goals.filter((g) => g.category === "primary");
  const secondary = goals.filter((g) => g.category === "secondary");

  return (
    <div>
      <PageHeader
        title="Metas"
        subtitle="Saúde, desempenho e sustentabilidade em primeiro lugar."
        action={
          <Button size="sm" onClick={() => setSheet({ open: true, goal: null })}>
            <Plus className="h-4 w-4" /> Meta
          </Button>
        }
      />
      <Segmented
        value={filter}
        onChange={setFilter}
        className="mb-3"
        options={[
          { value: "active", label: "Em andamento" },
          { value: "done", label: "Encerradas" },
          { value: "all", label: "Todas" },
        ]}
      />
      <InfoNote>15% de gordura é uma referência, não um número a ser atingido a qualquer custo. O app acompanha também força, cintura, fotos, recuperação e desempenho nas lutas.</InfoNote>

      {goals.length === 0 && (
        <div className="mt-4">
          <EmptyState icon={<Target className="h-8 w-8" />} title="Nenhuma meta aqui" action={<Button size="sm" onClick={() => setSheet({ open: true, goal: null })}>Criar meta</Button>} />
        </div>
      )}
      {primary.length > 0 && <SectionTitle>Principal</SectionTitle>}
      <div className="space-y-3">
        {primary.map((g) => (
          <GoalCard key={g.id} g={g} ds={ds} onEdit={() => setSheet({ open: true, goal: g })} onUpdate={() => setUpdate(g)} />
        ))}
      </div>
      {secondary.length > 0 && <SectionTitle>Secundárias</SectionTitle>}
      <div className="space-y-3">
        {secondary.map((g) => (
          <GoalCard key={g.id} g={g} ds={ds} onEdit={() => setSheet({ open: true, goal: g })} onUpdate={() => setUpdate(g)} />
        ))}
      </div>

      <GoalForm open={sheet.open} goal={sheet.goal} ds={ds} onClose={() => setSheet({ open: false })} />
      <GoalUpdateForm goal={update} ds={ds} onClose={() => setUpdate(null)} />
    </div>
  );
}

function GoalCard({ g, ds, onEdit, onUpdate }: { g: Goal; ds: Dataset; onEdit: () => void; onUpdate: () => void }) {
  const m = useMutate();
  const { toast, confirm } = useUi();
  const [open, setOpen] = useState(false);
  const auto = autoGoalValue(g, ds);
  const cur = auto.value;
  const prog = goalProgress(g, cur);
  const elapsed = goalTimeElapsed(g);
  const reached = isGoalReached(g, cur);
  const updates = ds.goalUpdates.filter((u) => u.goal_id === g.id).sort((a, b) => b.recorded_on.localeCompare(a.recorded_on));
  const daysLeft = diffDays(today(), g.due_date);
  const overdue = g.status === "active" && daysLeft < 0;

  const markAchieved = async () => {
    if (!(await confirm({ title: "Marcar meta como atingida?", confirmLabel: "Confirmar" }))) return;
    try {
      await m.update("goals", g.id, { status: "achieved", completed_at: new Date().toISOString(), current_value: cur });
      await m.insert("goal_updates", { goal_id: g.id, recorded_on: today(), value: cur, notes: "Meta atingida" });
      toast("Parabéns! Meta concluída 🎯");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <button className="min-w-0 text-left" onClick={onEdit}>
          <p className="font-semibold leading-snug">{g.title}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone={STATUS_TONE[g.status]}>{GOAL_STATUS_LABELS[g.status]}</Badge>
            <Badge>{HORIZON_LABELS[g.horizon]}</Badge>
            {overdue && <Badge tone="yellow">Prazo vencido</Badge>}
          </div>
        </button>
        <div className="text-right">
          <p className="tabular text-lg font-semibold">{cur !== null ? fmtNum(cur) : "—"}</p>
          <p className="text-[11px] text-muted">
            meta {g.target_value !== null ? fmtNum(g.target_value) : "—"} {g.unit}
          </p>
        </div>
      </div>
      {g.description && <p className="mt-2 text-xs leading-5 text-muted">{g.description}</p>}
      <div className="mt-3 space-y-2">
        <div>
          <div className="mb-1 flex justify-between text-[11px] text-subtle">
            <span>Progresso {g.start_value !== null ? `(início ${fmtNum(g.start_value)} ${g.unit ?? ""})` : ""}</span>
            <span>{prog !== null ? `${Math.round(prog)}%` : "sem dados"}</span>
          </div>
          <ProgressBar value={prog} />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-[11px] text-subtle">
            <span>Tempo decorrido</span>
            <span>{g.status === "active" ? (daysLeft >= 0 ? `${daysLeft} dia(s) restantes` : `${-daysLeft} dia(s) após o prazo`) : formatDate(g.due_date, { withYear: true })}</span>
          </div>
          <ProgressBar value={elapsed} tone="neutral" />
        </div>
        <p className="text-[11px] text-subtle">Indicador: {GOAL_METRICS[g.metric]?.label ?? g.metric}. {auto.basis}</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={onUpdate}>
          Registrar progresso
        </Button>
        {g.status === "active" && reached && (
          <Button size="sm" onClick={markAchieved}>
            <CheckCircle2 className="h-4 w-4" /> Marcar como atingida
          </Button>
        )}
        {updates.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => setOpen((o) => !o)}>
            Histórico ({updates.length}) <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
          </Button>
        )}
      </div>
      {open && (
        <ul className="mt-2 divide-y divide-line/60 text-xs">
          {updates.map((u) => (
            <li key={u.id} className="flex justify-between gap-2 py-2">
              <span className="text-muted">{formatDate(u.recorded_on, { withYear: true })}</span>
              <span className="flex-1 truncate text-subtle">{u.notes}</span>
              <span className="tabular">{u.value !== null ? `${fmtNum(u.value)} ${g.unit ?? ""}` : "—"}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function GoalForm({ open, goal, ds, onClose }: { open: boolean; goal?: Goal | null; ds: Dataset; onClose: () => void }) {
  const m = useMutate();
  const fields: FieldDef[] = [
    { name: "title", label: "Descrição curta", type: "text", required: true },
    { name: "description", label: "Detalhes", type: "textarea" },
    { name: "category", label: "Tipo", type: "select", required: true, half: true, options: [{ value: "primary", label: "Principal" }, { value: "secondary", label: "Secundária" }] },
    { name: "horizon", label: "Prazo", type: "select", required: true, half: true, options: Object.entries(HORIZON_LABELS).map(([value, label]) => ({ value, label })) },
    { name: "metric", label: "Indicador", type: "select", required: true, options: Object.entries(GOAL_METRICS).map(([value, x]) => ({ value, label: x.label })), help: "Indicadores automáticos são calculados com seus registros; 'Personalizado' é atualizado manualmente." },
    { name: "unit", label: "Unidade", type: "text", half: true },
    { name: "direction", label: "Direção", type: "select", required: true, half: true, options: [{ value: "decrease", label: "Diminuir" }, { value: "increase", label: "Aumentar" }, { value: "maintain", label: "Manter" }] },
    { name: "start_value", label: "Valor inicial", type: "number", half: true, help: "Deixe vazio para usar o valor atual calculado (se houver)." },
    { name: "target_value", label: "Valor desejado", type: "number", required: true, half: true },
    { name: "start_date", label: "Início", type: "date", required: true, half: true },
    { name: "due_date", label: "Prazo final", type: "date", half: true, help: "Calculado pelo prazo escolhido se vazio." },
    { name: "status", label: "Status", type: "select", required: true, options: Object.entries(GOAL_STATUS_LABELS).map(([value, label]) => ({ value, label })) },
  ];
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={goal ? "Editar meta" : "Nova meta"}
      fields={fields}
      initial={
        goal
          ? { ...goal }
          : { title: "", description: "", category: "secondary", horizon: "30d", metric: "custom", unit: "", direction: "increase", start_value: "", target_value: "", start_date: today(), due_date: "", status: "active" }
      }
      onSubmit={async (v) => {
        const horizon = v.horizon as Goal["horizon"];
        const start = v.start_date as string;
        let due = (v.due_date as string) || null;
        if (!due || (goal && goal.horizon !== horizon && v.due_date === goal.due_date)) {
          if (horizon === "custom" && !due) throw new Error("Informe o prazo final para metas personalizadas.");
          if (horizon !== "custom") due = addDays(start, HORIZON_DAYS[horizon]);
        }
        if (due! < start) throw new Error("O prazo deve ser após o início.");
        const metric = v.metric as string;
        let startValue = v.start_value as number | null;
        if (startValue === null && GOAL_METRICS[metric]?.auto) {
          startValue = autoGoalValue({ ...(goal ?? ({} as Goal)), metric, start_date: start } as Goal, ds).value;
        }
        const status = v.status as GoalStatus;
        const payload = {
          title: v.title as string,
          description: (v.description as string) || null,
          category: v.category as Goal["category"],
          horizon,
          metric,
          unit: (v.unit as string) || GOAL_METRICS[metric]?.unit || null,
          direction: v.direction as Goal["direction"],
          start_value: startValue,
          target_value: v.target_value as number,
          start_date: start,
          due_date: due!,
          status,
          completed_at: status === "achieved" ? goal?.completed_at ?? new Date().toISOString() : null,
        };
        if (goal) await m.update("goals", goal.id, payload);
        else await m.insert("goals", { ...payload, current_value: null });
      }}
      onDelete={goal ? () => m.remove("goals", goal.id) : undefined}
    />
  );
}

function GoalUpdateForm({ goal, ds, onClose }: { goal: Goal | null; ds: Dataset; onClose: () => void }) {
  const m = useMutate();
  if (!goal) return null;
  const auto = autoGoalValue(goal, ds);
  const isAuto = GOAL_METRICS[goal.metric]?.auto;
  const fields: FieldDef[] = [
    { name: "recorded_on", label: "Data", type: "date", required: true, half: true },
    { name: "value", label: `Valor (${goal.unit ?? ""})`, type: "number", half: true, help: isAuto ? "Pré-preenchido com o valor calculado dos seus registros." : undefined },
    { name: "notes", label: "Observação", type: "textarea" },
  ];
  return (
    <FormSheet
      open={!!goal}
      onClose={onClose}
      title="Registrar progresso"
      fields={fields}
      initial={{ recorded_on: today(), value: auto.value !== null ? Math.round(auto.value * 100) / 100 : "", notes: "" }}
      successMessage="Progresso registrado"
      onSubmit={async (v) => {
        await m.insert("goal_updates", { goal_id: goal.id, recorded_on: v.recorded_on as string, value: v.value as number | null, notes: (v.notes as string) || null });
        if (!isAuto && v.value !== null) await m.update("goals", goal.id, { current_value: v.value as number });
      }}
    />
  );
}
