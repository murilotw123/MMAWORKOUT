"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Select } from "@/components/ui/form";
import { Badge, Button, Card, EmptyState, ErrorState, PageLoading, Segmented, Spinner } from "@/components/ui/primitives";
import type { Dataset } from "@/lib/analytics/dataset";
import { useDataset, useUnits } from "@/lib/data/hooks";
import { formatDate, formatDateTime } from "@/lib/dates";
import { CARDIO_LABELS, METRIC_LABELS, MODALITY_LABELS, POSE_LABELS, TABLE_LABELS, mealLabel } from "@/lib/labels";
import { getSupabase } from "@/lib/supabase/client";
import type { AuditEntry } from "@/lib/types";
import { displayUnit, displayValue, fmtNum, kgTo } from "@/lib/units";

const PAGE = 50;
const HIDDEN = new Set(["id", "user_id", "created_at", "updated_at"]);

export default function HistoryPage() {
  const [tab, setTab] = useState<"records" | "audit">("records");
  return (
    <div>
      <PageHeader title="Histórico" subtitle="Tudo que você registrou, com datas de criação e alteração." />
      <Segmented
        value={tab}
        onChange={setTab}
        className="mb-4"
        options={[
          { value: "records", label: "Registros" },
          { value: "audit", label: "Alterações (auditoria)" },
        ]}
      />
      {tab === "records" ? <Records /> : <Audit />}
    </div>
  );
}

type Rec = { id: string; date: string; table: string; title: string; detail: string; href: string; created_at: string; updated_at: string };

function buildRecords(ds: Dataset, u: ReturnType<typeof useUnits>): Rec[] {
  const out: Rec[] = [];
  const base = (r: { id: string; created_at: string; updated_at: string }) => ({ id: r.id, created_at: r.created_at, updated_at: r.updated_at });
  ds.measurements.forEach((m) =>
    out.push({ ...base(m), date: m.measured_on, table: "body_measurements", title: `${m.metric === "custom" ? m.custom_name : METRIC_LABELS[m.metric]}: ${fmtNum(displayValue(m.metric, Number(m.value), m.unit, u), 2)} ${displayUnit(m.metric, m.unit, u)}`, detail: `${m.is_estimate ? "Estimativa" : "Medido"}${m.method ? ` · ${m.method}` : ""}`, href: "/body" }),
  );
  ds.photos.forEach((p) => out.push({ ...base(p), date: p.taken_on, table: "progress_photos", title: `Foto · ${POSE_LABELS[p.pose]}`, detail: p.notes ?? "", href: "/body/photos" }));
  ds.sessions.forEach((s) => out.push({ ...base(s), date: s.performed_on, table: "workout_sessions", title: `Musculação · ${s.name}`, detail: `${ds.sets.filter((x) => x.session_id === s.id).length} séries`, href: `/strength/workout?id=${s.id}` }));
  ds.fights.forEach((f) => out.push({ ...base(f), date: f.performed_on, table: "fight_sessions", title: `${MODALITY_LABELS[f.modality]} · ${f.duration_min} min`, detail: [f.session_type, f.techniques].filter(Boolean).join(" · "), href: "/fights" }));
  ds.cardio.forEach((c) => out.push({ ...base(c), date: c.performed_on, table: "cardio_sessions", title: `${CARDIO_LABELS[c.activity]} · ${c.duration_min} min`, detail: c.distance_km ? `${c.distance_km} km` : "", href: "/cardio" }));
  ds.foodLogs.forEach((f) => out.push({ ...base(f), date: f.eaten_on, table: "food_logs", title: `${mealLabel(f.meal)} · ${f.name}`, detail: `${fmtNum(Number(f.quantity))} ${f.unit} · ${f.kcal ?? "?"} kcal · ${f.protein_g ?? "?"} g prot.`, href: "/nutrition" }));
  ds.water.forEach((w) => out.push({ ...base(w), date: w.logged_on, table: "water_logs", title: `Água · ${w.amount_ml} ml`, detail: "", href: "/water" }));
  ds.supplementLogs.forEach((l) => out.push({ ...base(l), date: l.taken_on, table: "supplement_logs", title: `Suplemento · ${ds.supplements.find((s) => s.id === l.supplement_id)?.name ?? "—"}`, detail: l.taken ? "Tomado" : "Não tomado", href: "/supplements" }));
  ds.recovery.forEach((r) => out.push({ ...base(r), date: r.logged_on, table: "recovery_logs", title: `Recuperação · ${r.sleep_hours ?? "?"} h de sono`, detail: [r.muscle_fatigue && `fadiga ${r.muscle_fatigue}/5`, r.stress && `estresse ${r.stress}/5`].filter(Boolean).join(" · "), href: "/recovery" }));
  ds.checkins.forEach((c) => out.push({ ...base(c), date: c.checkin_on, table: "daily_checkins", title: "Check-in diário", detail: c.notes ?? "", href: "/checkins" }));
  ds.reports.forEach((r) => out.push({ ...base(r), date: r.period_end, table: "reports", title: r.title, detail: r.source === "ai" ? "Gerado por IA" : "Automático", href: `/checkins?report=${r.id}` }));
  ds.goals.forEach((g) => out.push({ ...base(g), date: g.start_date, table: "goals", title: `Meta · ${g.title}`, detail: g.status === "achieved" ? `Concluída${g.completed_at ? ` em ${formatDate(g.completed_at.slice(0, 10), { withYear: true })}` : ""}` : g.status, href: "/goals" }));
  ds.competitions.forEach((c) => out.push({ ...base(c), date: c.event_date, table: "competitions", title: `Competição · ${c.name}`, detail: c.result ?? "", href: "/fights" }));
  ds.events.forEach((e) => out.push({ ...base(e), date: e.event_date, table: "calendar_events", title: `Compromisso · ${e.title}`, detail: e.notes ?? "", href: "/calendar" }));
  return out.sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));
}

function Records() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const u = useUnits();
  const [table, setTable] = useState("all");
  const [limit, setLimit] = useState(150);
  const all = useMemo(() => (ds ? buildRecords(ds, u) : []), [ds, u]);
  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;
  const list = all.filter((r) => table === "all" || r.table === table);
  const byDate = new Map<string, Rec[]>();
  list.slice(0, limit).forEach((r) => byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]));

  return (
    <div>
      <Select value={table} onChange={(e) => setTable(e.target.value)} className="mb-3">
        <option value="all">Todos os módulos ({all.length})</option>
        {[...new Set(all.map((r) => r.table))].map((t) => (
          <option key={t} value={t}>
            {TABLE_LABELS[t] ?? t} ({all.filter((r) => r.table === t).length})
          </option>
        ))}
      </Select>
      {list.length === 0 ? (
        <EmptyState title="Nada registrado ainda" />
      ) : (
        <div className="space-y-4">
          {[...byDate.entries()].map(([date, recs]) => (
            <section key={date}>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-subtle">{formatDate(date, { withYear: true, withWeekday: true })}</h3>
              <Card className="divide-y divide-line/60 p-0">
                {recs.map((r) => (
                  <Link key={`${r.table}-${r.id}`} href={r.href} className="block px-4 py-2.5 hover:bg-surface-2/60">
                    <p className="text-sm">{r.title}</p>
                    {r.detail && <p className="truncate text-xs text-muted">{r.detail}</p>}
                    <p className="text-[10px] text-subtle">
                      Criado {formatDateTime(r.created_at)}
                      {r.updated_at.slice(0, 19) !== r.created_at.slice(0, 19) && ` · alterado ${formatDateTime(r.updated_at)}`}
                    </p>
                  </Link>
                ))}
              </Card>
            </section>
          ))}
          {list.length > limit && (
            <Button variant="secondary" className="w-full" onClick={() => setLimit((l) => l + 150)}>
              Carregar mais
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function fmtVal(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "sim" : "não";
  if (typeof v === "object") return JSON.stringify(v).slice(0, 80);
  return String(v);
}

function Audit() {
  const [table, setTable] = useState("all");
  const [action, setAction] = useState("all");
  const q = useInfiniteQuery({
    queryKey: ["table", "audit_log", table, action],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let query = getSupabase().from("audit_log").select("*").order("created_at", { ascending: false }).range(pageParam, pageParam + PAGE - 1);
      if (table !== "all") query = query.eq("table_name", table);
      if (action !== "all") query = query.eq("action", action);
      const { data, error } = await query;
      if (error) throw error;
      return data as AuditEntry[];
    },
    getNextPageParam: (last, pages) => (last.length === PAGE ? pages.length * PAGE : undefined),
  });
  const rows = q.data?.pages.flat() ?? [];

  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <Select value={table} onChange={(e) => setTable(e.target.value)}>
          <option value="all">Todas as áreas</option>
          {Object.entries(TABLE_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Select value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="all">Todas as ações</option>
          <option value="insert">Criações</option>
          <option value="update">Alterações</option>
          <option value="delete">Exclusões</option>
        </Select>
      </div>
      {q.isLoading ? (
        <PageLoading />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : rows.length === 0 ? (
        <EmptyState title="Nenhuma alteração registrada" />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {rows.map((r) => (
            <AuditRow key={r.id} r={r} />
          ))}
        </Card>
      )}
      {q.hasNextPage && (
        <Button variant="secondary" className="mt-3 w-full" onClick={() => q.fetchNextPage()} loading={q.isFetchingNextPage}>
          Carregar mais
        </Button>
      )}
      <p className="mt-3 text-[11px] text-subtle">A auditoria é gravada automaticamente pelo banco e não pode ser editada. Nada é apagado automaticamente.</p>
    </div>
  );
}

function AuditRow({ r }: { r: AuditEntry }) {
  const [open, setOpen] = useState(false);
  const u = useUnits();
  const changes =
    r.action === "update" && r.old_data && r.new_data
      ? Object.keys(r.new_data).filter((k) => !HIDDEN.has(k) && JSON.stringify(r.old_data![k]) !== JSON.stringify(r.new_data![k]))
      : [];
  const data = r.new_data ?? r.old_data ?? {};
  const label = (data.name ?? data.title ?? data.metric ?? data.meal ?? "") as string;
  const tone = r.action === "insert" ? "green" : r.action === "update" ? "blue" : "red";
  const actionLabel = { insert: "criado", update: "alterado", delete: "excluído" }[r.action];
  return (
    <div className="px-4 py-2.5">
      <button className="flex w-full items-center gap-2 text-left" onClick={() => setOpen((o) => !o)}>
        <Badge tone={tone}>{actionLabel}</Badge>
        <span className="min-w-0 flex-1 truncate text-sm">
          {TABLE_LABELS[r.table_name] ?? r.table_name}
          {label && <span className="text-muted"> · {r.table_name === "body_measurements" ? METRIC_LABELS[label as keyof typeof METRIC_LABELS] ?? label : label}</span>}
        </span>
        <span className="text-[10px] text-subtle">{formatDateTime(r.created_at)}</span>
        <ChevronDown className={`h-3.5 w-3.5 text-subtle transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {r.action === "update" && changes.length > 0 && (
        <p className="mt-1 text-xs text-muted">
          {changes.slice(0, 4).map((k) => {
            const isW = r.table_name === "body_measurements" && k === "value" && data.metric === "weight";
            const f = (v: unknown) => (isW && typeof v === "number" ? `${fmtNum(kgTo(v, u.weight))} ${u.weight}` : fmtVal(v));
            return (
              <span key={k} className="mr-3 inline-block">
                {k}: <span className="text-subtle line-through">{f(r.old_data![k])}</span> → <span className="text-fg">{f(r.new_data![k])}</span>
              </span>
            );
          })}
        </p>
      )}
      {open && (
        <pre className="mt-2 max-h-60 overflow-auto rounded-lg bg-surface-2 p-2 text-[10px] leading-4 text-muted">
          {JSON.stringify(Object.fromEntries(Object.entries(data).filter(([k]) => !HIDDEN.has(k))), null, 2)}
        </pre>
      )}
      {!open && false && <Spinner />}
    </div>
  );
}
