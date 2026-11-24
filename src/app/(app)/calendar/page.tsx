"use client";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader, TrainingTabs } from "@/components/layout/page-header";
import { FormSheet, type FieldDef } from "@/components/ui/form";
import { Sheet } from "@/components/ui/overlay";
import { Badge, Button, Card, ErrorState, PageLoading, Segmented, cn } from "@/components/ui/primitives";
import type { Dataset } from "@/lib/analytics/dataset";
import { useDataset, useMutate } from "@/lib/data/hooks";
import { MONTHS, WEEKDAYS_SHORT, addDays, dateRange, endOfMonth, formatDate, startOfMonth, startOfWeek, today, weekday } from "@/lib/dates";
import { EVENT_KIND_COLORS, EVENT_KIND_LABELS, MODALITY_LABELS } from "@/lib/labels";
import type { CalendarEvent, EventKind } from "@/lib/types";

type Item = { id: string; kind: EventKind; title: string; status: "done" | "planned" | "event"; href?: string; event?: CalendarEvent; time?: string | null };

function buildItems(ds: Dataset, from: string, to: string): Map<string, Item[]> {
  const map = new Map<string, Item[]>();
  const push = (d: string, it: Item) => {
    if (d < from || d > to) return;
    map.set(d, [...(map.get(d) ?? []), it]);
  };
  ds.sessions.forEach((s) => push(s.performed_on, { id: s.id, kind: "strength", title: s.name, status: "done", href: `/strength/workout?id=${s.id}` }));
  ds.fights.forEach((f) => push(f.performed_on, { id: f.id, kind: f.modality, title: `${MODALITY_LABELS[f.modality]} · ${f.duration_min} min`, status: "done", href: "/fights" }));
  ds.cardio.forEach((c) => push(c.performed_on, { id: c.id, kind: "cardio", title: `Cardio · ${c.duration_min} min`, status: "done", href: "/cardio" }));
  ds.checkins.forEach((c) => push(c.checkin_on, { id: c.id, kind: "checkin", title: "Check-in diário", status: "done", href: "/checkins" }));
  ds.reports.forEach((r) => push(r.period_end, { id: r.id, kind: "checkin", title: r.title.split(" · ")[0], status: "done", href: `/checkins?report=${r.id}` }));
  ds.competitions.forEach((c) => push(c.event_date, { id: c.id, kind: "competition", title: c.name, status: "event", href: "/fights" }));
  const assessDays = new Set(ds.measurements.filter((m) => !m.is_estimate && ["waist", "body_fat", "chest", "arm"].includes(m.metric)).map((m) => m.measured_on));
  assessDays.forEach((d) => push(d, { id: `as-${d}`, kind: "assessment", title: "Avaliação física", status: "done", href: "/body" }));
  ds.events.forEach((e) => push(e.event_date, { id: e.id, kind: e.kind, title: e.title, status: e.completed ? "done" : "event", event: e, time: e.start_time }));

  // rotina planejada (somente quando não houve treino daquele template no dia)
  const planStart = ds.profile?.plan_start_date ?? from;
  for (const d of dateRange(from, to)) {
    if (d < planStart) continue;
    for (const tp of ds.templates.filter((x) => x.active && x.weekday === weekday(d))) {
      if (ds.sessions.some((s) => s.performed_on === d && (s.template_id === tp.id || s.name === tp.name))) continue;
      push(d, { id: `pl-${tp.id}-${d}`, kind: "strength", title: tp.name, status: "planned", href: d >= today() ? `/strength/workout?template=${tp.id}` : undefined });
    }
  }
  return map;
}

const TRAINING_KINDS: EventKind[] = ["strength", "bjj", "muay_thai", "cardio", "competition"];

export default function CalendarPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const [view, setView] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState(today());
  const [day, setDay] = useState<string | null>(null);
  const [evSheet, setEvSheet] = useState<{ open: boolean; ev?: CalendarEvent | null; date?: string }>({ open: false });
  const t = today();

  const range = useMemo(() => {
    if (view === "week") {
      const s = startOfWeek(anchor);
      return { from: s, to: addDays(s, 6) };
    }
    const s = startOfWeek(startOfMonth(anchor));
    const e = addDays(startOfWeek(endOfMonth(anchor)), 6);
    return { from: s, to: e };
  }, [anchor, view]);

  const items = useMemo(() => (ds ? buildItems(ds, range.from, range.to) : new Map<string, Item[]>()), [ds, range]);

  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;

  const days = dateRange(range.from, range.to);
  const isRest = (d: string) => {
    const its = items.get(d) ?? [];
    return !its.some((i) => TRAINING_KINDS.includes(i.kind) && i.status !== "event") || its.some((i) => i.kind === "rest");
  };
  const shift = (n: number) => {
    if (view === "week") setAnchor(addDays(anchor, 7 * n));
    else {
      const d = new Date(anchor + "T00:00:00");
      d.setDate(1);
      d.setMonth(d.getMonth() + n);
      setAnchor(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`);
    }
  };
  const monthIdx = Number(anchor.slice(5, 7)) - 1;

  return (
    <div>
      <PageHeader
        title="Calendário"
        subtitle="Rotina, treinos e compromissos."
        action={
          <Button size="sm" onClick={() => setEvSheet({ open: true, ev: null, date: day ?? t })}>
            <Plus className="h-4 w-4" /> Compromisso
          </Button>
        }
      />
      <TrainingTabs />

      <div className="mb-3 flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => shift(-1)} aria-label="Anterior">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <button className="flex-1 text-center text-sm font-semibold" onClick={() => setAnchor(t)}>
          {view === "month" ? `${MONTHS[monthIdx]} ${anchor.slice(0, 4)}` : `${formatDate(range.from)} – ${formatDate(range.to, { withYear: true })}`}
        </button>
        <Button variant="ghost" size="icon" onClick={() => shift(1)} aria-label="Próximo">
          <ChevronRight className="h-5 w-5" />
        </Button>
        <Segmented
          value={view}
          onChange={setView}
          className="w-40"
          options={[
            { value: "month", label: "Mês" },
            { value: "week", label: "Semana" },
          ]}
        />
      </div>

      {view === "month" ? (
        <Card className="p-2">
          <div className="grid grid-cols-7 text-center text-[10px] font-medium uppercase text-subtle">
            {[1, 2, 3, 4, 5, 6, 0].map((i) => (
              <div key={i} className="py-1">
                {WEEKDAYS_SHORT[i]}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => {
              const its = items.get(d) ?? [];
              const out = Number(d.slice(5, 7)) - 1 !== monthIdx;
              const rest = isRest(d);
              return (
                <button
                  key={d}
                  onClick={() => setDay(d)}
                  className={cn(
                    "flex aspect-square flex-col items-center rounded-xl p-1 text-xs transition-colors sm:aspect-auto sm:h-20",
                    out && "opacity-35",
                    d === t ? "ring-1 ring-accent" : "",
                    rest ? "bg-surface-2/40" : "bg-surface-2",
                  )}
                >
                  <span className={cn("tabular", d === t && "font-bold text-accent")}>{Number(d.slice(8))}</span>
                  <div className="mt-auto flex flex-wrap justify-center gap-0.5 pb-0.5">
                    {its.slice(0, 5).map((i) => (
                      <span key={i.id} className={cn("h-1.5 w-1.5 rounded-full", EVENT_KIND_COLORS[i.kind], i.status === "planned" && "opacity-40")} />
                    ))}
                  </div>
                  {rest && !out && its.length === 0 && <span className="hidden text-[9px] text-subtle sm:block">descanso</span>}
                </button>
              );
            })}
          </div>
        </Card>
      ) : (
        <div className="space-y-2">
          {days.map((d) => {
            const its = items.get(d) ?? [];
            return (
              <Card key={d} className={cn("p-3", d === t && "border-accent/40", isRest(d) && "bg-surface/60")}>
                <button className="flex w-full items-center justify-between" onClick={() => setDay(d)}>
                  <span className="text-sm font-semibold">{formatDate(d, { withWeekday: true })}</span>
                  {isRest(d) && <Badge>Descanso</Badge>}
                </button>
                {its.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {its.map((i) => (
                      <ItemRow key={i.id} item={i} onEdit={(ev) => setEvSheet({ open: true, ev })} />
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-muted">
        {(Object.keys(EVENT_KIND_LABELS) as EventKind[]).map((k) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className={cn("h-2 w-2 rounded-full", EVENT_KIND_COLORS[k])} />
            {EVENT_KIND_LABELS[k]}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400 opacity-40" /> Planejado
        </span>
      </div>

      <Sheet open={!!day} onClose={() => setDay(null)} title={day ? formatDate(day, { withWeekday: true, withYear: true }) : ""}>
        {day && (
          <div>
            {(items.get(day) ?? []).length === 0 ? (
              <p className="text-sm text-muted">{isRest(day) ? "Dia de descanso — nada registrado ou programado." : "Nada registrado."}</p>
            ) : (
              <ul className="space-y-2">
                {(items.get(day) ?? []).map((i) => (
                  <ItemRow key={i.id} item={i} onEdit={(ev) => { setDay(null); setEvSheet({ open: true, ev }); }} />
                ))}
              </ul>
            )}
            <Button className="mt-4 w-full" variant="secondary" onClick={() => { const d = day; setDay(null); setEvSheet({ open: true, ev: null, date: d }); }}>
              <Plus className="h-4 w-4" /> Adicionar compromisso neste dia
            </Button>
          </div>
        )}
      </Sheet>
      <EventForm open={evSheet.open} ev={evSheet.ev} date={evSheet.date} onClose={() => setEvSheet({ open: false })} />
    </div>
  );
}

function ItemRow({ item, onEdit }: { item: Item; onEdit: (ev: CalendarEvent) => void }) {
  const content = (
    <span className="flex items-center gap-2 text-sm">
      <span className={cn("h-2 w-2 shrink-0 rounded-full", EVENT_KIND_COLORS[item.kind], item.status === "planned" && "opacity-40")} />
      <span className={cn("flex-1", item.status === "planned" && "text-muted")}>
        {item.time ? `${item.time.slice(0, 5)} · ` : ""}
        {item.title}
      </span>
      <span className="text-[10px] text-subtle">{item.status === "planned" ? "planejado" : item.status === "done" ? "feito" : EVENT_KIND_LABELS[item.kind]}</span>
    </span>
  );
  if (item.event) return <li><button className="w-full text-left" onClick={() => onEdit(item.event!)}>{content}</button></li>;
  if (item.href) return <li><Link href={item.href}>{content}</Link></li>;
  return <li>{content}</li>;
}

function EventForm({ open, ev, date, onClose }: { open: boolean; ev?: CalendarEvent | null; date?: string; onClose: () => void }) {
  const m = useMutate();
  const fields: FieldDef[] = [
    { name: "title", label: "Título", type: "text", required: true },
    { name: "kind", label: "Tipo", type: "select", required: true, options: (Object.keys(EVENT_KIND_LABELS) as EventKind[]).map((k) => ({ value: k, label: EVENT_KIND_LABELS[k] })) },
    { name: "event_date", label: "Data", type: "date", required: true },
    { name: "start_time", label: "Início", type: "time", half: true },
    { name: "end_time", label: "Fim", type: "time", half: true },
    { name: "notes", label: "Notas", type: "textarea" },
    { name: "completed", label: "Concluído", type: "toggle" },
  ];
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={ev ? "Editar compromisso" : "Novo compromisso"}
      fields={fields}
      initial={ev ? { ...ev, start_time: ev.start_time?.slice(0, 5) ?? "", end_time: ev.end_time?.slice(0, 5) ?? "" } : { title: "", kind: "other", event_date: date ?? today(), start_time: "", end_time: "", notes: "", completed: false }}
      onSubmit={async (v) => {
        if (v.start_time && v.end_time && String(v.end_time) < String(v.start_time)) throw new Error("O horário de fim deve ser após o início.");
        const payload = { title: v.title as string, kind: v.kind as EventKind, event_date: v.event_date as string, start_time: (v.start_time as string) || null, end_time: (v.end_time as string) || null, notes: (v.notes as string) || null, completed: Boolean(v.completed) };
        if (ev) await m.update("calendar_events", ev.id, payload);
        else await m.insert("calendar_events", payload);
      }}
      onDelete={ev ? () => m.remove("calendar_events", ev.id) : undefined}
    />
  );
}
