"use client";
import { Plus, Swords, Trophy } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { SERIES, StackedBars } from "@/components/charts";
import { PageHeader, TrainingTabs } from "@/components/layout/page-header";
import { FormSheet, type FieldDef } from "@/components/ui/form";
import { Badge, Button, Card, CardTitle, EmptyState, ErrorState, PageLoading, SectionTitle, Segmented, Stat } from "@/components/ui/primitives";
import { mean, nonNull } from "@/lib/analytics/stats";
import { weeklyFrequency } from "@/lib/analytics/training";
import { useDataset, useMutate } from "@/lib/data/hooks";
import { MONTHS_SHORT, addDays, diffDays, formatDate, relativeDay, startOfWeek, today } from "@/lib/dates";
import { BJJ_SESSION_TYPES, MODALITY_LABELS, MT_SESSION_TYPES } from "@/lib/labels";
import type { Competition, FightSession, Modality } from "@/lib/types";
import { fmtNum } from "@/lib/units";

export default function FightsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Fights />
    </Suspense>
  );
}

function Fights() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const params = useSearchParams();
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | Modality>("all");
  const [sheet, setSheet] = useState<{ open: boolean; rec?: FightSession | null; modality?: Modality }>({ open: false });
  const [comp, setComp] = useState<{ open: boolean; rec?: Competition | null }>({ open: false });
  const t = today();

  useEffect(() => {
    if (params.get("new") === "1") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSheet({ open: true, rec: null });
      router.replace("/fights");
    }
  }, [params, router]);

  const a = useMemo(() => {
    if (!ds) return null;
    const f30 = ds.fights.filter((f) => f.performed_on >= addDays(t, -29));
    const f90 = ds.fights.filter((f) => f.performed_on >= addDays(t, -89));
    const months: { x: string; bjj: number; muay_thai: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months.push({ x: key, bjj: ds.fights.filter((f) => f.performed_on.startsWith(key) && f.modality === "bjj").length, muay_thai: ds.fights.filter((f) => f.performed_on.startsWith(key) && f.modality === "muay_thai").length });
    }
    return {
      week: ds.fights.filter((f) => f.performed_on >= startOfWeek(t)).length,
      hours30: f30.reduce((s, f) => s + f.duration_min, 0) / 60,
      perWeek90: (f90.length / Math.min(90, Math.max(7, ds.fights.length ? diffDays(ds.fights.map((f) => f.performed_on).sort()[0], t) + 1 : 90))) * 7,
      bjj30: f30.filter((f) => f.modality === "bjj").length,
      mt30: f30.filter((f) => f.modality === "muay_thai").length,
      intensity30: mean(nonNull(f30.map((f) => f.intensity))),
      perf30: mean(nonNull(f30.map((f) => f.performance))),
      weekly: weeklyFrequency([], ds.fights, [], addDays(t, -83), t).map((w) => ({ x: w.week, bjj: w.bjj, muay_thai: w.muay_thai, hours: Math.round((w.fightMinutes / 60) * 10) / 10 })),
      months,
    };
  }, [ds, t]);

  if (isLoading) return <PageLoading />;
  if (error || !ds || !a) return <ErrorState error={error} onRetry={refetch} />;

  const list = [...ds.fights].filter((f) => filter === "all" || f.modality === filter).sort((x, y) => y.performed_on.localeCompare(x.performed_on) || y.created_at.localeCompare(x.created_at));
  const comps = [...ds.competitions].sort((x, y) => x.event_date.localeCompare(y.event_date));
  const upcoming = comps.filter((c) => c.event_date >= t);
  const past = comps.filter((c) => c.event_date < t).reverse();

  return (
    <div>
      <PageHeader
        title="Lutas"
        subtitle="Jiu-jitsu e Muay Thai"
        action={
          <Button size="sm" onClick={() => setSheet({ open: true, rec: null })}>
            <Plus className="h-4 w-4" /> Sessão
          </Button>
        }
      />
      <TrainingTabs />

      {upcoming[0] && (
        <Card className="mb-3 flex items-center gap-3 border-rose-400/30">
          <Trophy className="h-6 w-6 text-rose-300" />
          <div className="flex-1">
            <p className="text-sm font-semibold">{upcoming[0].name}</p>
            <p className="text-xs text-muted">
              {formatDate(upcoming[0].event_date, { withYear: true })} · faltam {diffDays(t, upcoming[0].event_date)} dias{upcoming[0].category ? ` · ${upcoming[0].category}` : ""}
            </p>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Esta semana" value={a.week} sub="sessões" />
        <Stat label="Horas · 30 dias" value={fmtNum(a.hours30)} unit="h" sub={`${a.bjj30} jiu-jitsu · ${a.mt30} muay thai`} />
        <Stat label="Média semanal" value={fmtNum(a.perWeek90)} sub="sessões/semana (90 dias)" />
        <Stat label="Intensidade média" value={a.intensity30 !== null ? fmtNum(a.intensity30) : "—"} unit={a.intensity30 !== null ? "/10" : undefined} sub={a.perf30 !== null ? `desempenho ${fmtNum(a.perf30)}/10` : "30 dias"} />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card>
          <CardTitle>Sessões por semana (12 semanas)</CardTitle>
          <StackedBars
            data={a.weekly}
            series={[
              { key: "bjj", name: "Jiu-jitsu", color: SERIES.bjj },
              { key: "muay_thai", name: "Muay Thai", color: SERIES.muay_thai },
            ]}
            xFormatter={(w) => formatDate(w)}
          />
        </Card>
        <Card>
          <CardTitle>Frequência mensal</CardTitle>
          <StackedBars
            data={a.months}
            series={[
              { key: "bjj", name: "Jiu-jitsu", color: SERIES.bjj },
              { key: "muay_thai", name: "Muay Thai", color: SERIES.muay_thai },
            ]}
            xFormatter={(m) => MONTHS_SHORT[Number(m.slice(5)) - 1]}
          />
        </Card>
      </div>

      <SectionTitle
        action={
          <Button size="sm" variant="ghost" onClick={() => setComp({ open: true, rec: null })}>
            <Plus className="h-3.5 w-3.5" /> Competição
          </Button>
        }
      >
        Competições
      </SectionTitle>
      {comps.length === 0 ? (
        <EmptyState title="Nenhuma competição cadastrada" description="Cadastre datas, categorias e objetivos." />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {[...upcoming, ...past].map((c) => (
            <button key={c.id} onClick={() => setComp({ open: true, rec: c })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/60">
              <div className="flex-1">
                <p className="text-sm font-medium">
                  {c.name} {c.event_date >= t ? <Badge tone="blue">próxima</Badge> : c.result ? <Badge>{c.result}</Badge> : null}
                </p>
                <p className="text-xs text-muted">{[c.modality ? (c.modality === "other" ? "Outro" : MODALITY_LABELS[c.modality]) : null, c.category, c.weight_class, c.location].filter(Boolean).join(" · ")}</p>
              </div>
              <span className="text-xs text-subtle">{formatDate(c.event_date, { withYear: true })}</span>
            </button>
          ))}
        </Card>
      )}

      <SectionTitle>Histórico</SectionTitle>
      <Segmented
        value={filter}
        onChange={setFilter}
        className="mb-3"
        options={[
          { value: "all", label: "Todas" },
          { value: "bjj", label: "Jiu-jitsu" },
          { value: "muay_thai", label: "Muay Thai" },
        ]}
      />
      {list.length === 0 ? (
        <EmptyState icon={<Swords className="h-8 w-8" />} title="Nenhuma sessão registrada" action={<Button size="sm" onClick={() => setSheet({ open: true, rec: null })}>Registrar sessão</Button>} />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {list.slice(0, 60).map((f) => (
            <button key={f.id} onClick={() => setSheet({ open: true, rec: f })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/60">
              <span className="h-8 w-1 rounded-full" style={{ background: SERIES[f.modality] }} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {MODALITY_LABELS[f.modality]} · {f.duration_min} min
                </p>
                <p className="truncate text-xs text-muted">
                  {[f.session_type, f.techniques, f.rolls ? `${f.rolls} rolas` : null, f.sparring_rounds ? `${f.sparring_rounds} rounds sparring` : null, f.intensity ? `intensidade ${f.intensity}/10` : null].filter(Boolean).join(" · ") || "—"}
                </p>
              </div>
              <span className="text-xs text-subtle">{relativeDay(f.performed_on)}</span>
            </button>
          ))}
        </Card>
      )}

      <FightForm open={sheet.open} rec={sheet.rec} onClose={() => setSheet({ open: false })} />
      <CompetitionForm open={comp.open} rec={comp.rec} onClose={() => setComp({ open: false })} />
    </div>
  );
}

function FightForm({ open, rec, onClose }: { open: boolean; rec?: FightSession | null; onClose: () => void }) {
  const m = useMutate();
  const isBjj = (v: Record<string, unknown>) => v.modality === "bjj";
  const fields: FieldDef[] = [
    { name: "modality", label: "Modalidade", type: "select", required: true, options: [{ value: "bjj", label: "Jiu-jitsu" }, { value: "muay_thai", label: "Muay Thai" }] },
    { name: "performed_on", label: "Data", type: "date", required: true, half: true },
    { name: "duration_min", label: "Duração", type: "number", required: true, min: 1, max: 600, step: 5, unit: "min", half: true },
    { name: "session_type", label: "Tipo de treino", type: "text", list: [...BJJ_SESSION_TYPES, ...MT_SESSION_TYPES] },
    { name: "techniques", label: "Técnica trabalhada", type: "text", placeholder: "ex.: passagem de guarda, raspagem de meia" },
    { name: "rolls", label: "Quantidade de rolas", type: "number", min: 0, max: 100, step: 1, hidden: (v) => !isBjj(v) },
    { name: "pad_rounds", label: "Manopla (rounds)", type: "number", min: 0, max: 100, step: 1, half: true, hidden: isBjj },
    { name: "bag_rounds", label: "Saco (rounds)", type: "number", min: 0, max: 100, step: 1, half: true, hidden: isBjj },
    { name: "sparring_rounds", label: "Sparring (rounds)", type: "number", min: 0, max: 100, step: 1, half: true, hidden: isBjj },
    { name: "conditioning_min", label: "Condicionamento", type: "number", min: 0, max: 300, step: 5, unit: "min", half: true, hidden: isBjj },
    { name: "intensity", label: "Intensidade", type: "scale", min: 1, max: 10, lowLabel: "leve", highLabel: "máxima" },
    { name: "difficulty", label: "Dificuldade", type: "scale", min: 1, max: 10, lowLabel: "fácil", highLabel: "muito difícil" },
    { name: "performance", label: "Desempenho percebido", type: "scale", min: 1, max: 10, lowLabel: "ruim", highLabel: "excelente" },
    { name: "notes", label: "Observações", type: "textarea" },
  ];
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={rec ? "Editar sessão" : "Nova sessão de luta"}
      fields={fields}
      initial={
        rec
          ? { ...rec }
          : { modality: "bjj", performed_on: today(), duration_min: 60, session_type: "", techniques: "", rolls: "", pad_rounds: "", bag_rounds: "", sparring_rounds: "", conditioning_min: "", intensity: null, difficulty: null, performance: null, notes: "" }
      }
      onSubmit={async (v) => {
        const payload = {
          modality: v.modality as Modality,
          performed_on: v.performed_on as string,
          duration_min: Number(v.duration_min),
          session_type: (v.session_type as string) || null,
          techniques: (v.techniques as string) || null,
          rolls: v.rolls as number | null,
          pad_rounds: v.pad_rounds as number | null,
          bag_rounds: v.bag_rounds as number | null,
          sparring_rounds: v.sparring_rounds as number | null,
          conditioning_min: v.conditioning_min as number | null,
          intensity: v.intensity as number | null,
          difficulty: v.difficulty as number | null,
          performance: v.performance as number | null,
          notes: (v.notes as string) || null,
        };
        if (rec) await m.update("fight_sessions", rec.id, payload);
        else await m.insert("fight_sessions", payload);
      }}
      onDelete={rec ? () => m.remove("fight_sessions", rec.id) : undefined}
    />
  );
}

function CompetitionForm({ open, rec, onClose }: { open: boolean; rec?: Competition | null; onClose: () => void }) {
  const m = useMutate();
  const fields: FieldDef[] = [
    { name: "name", label: "Evento", type: "text", required: true },
    { name: "event_date", label: "Data", type: "date", required: true, half: true },
    { name: "modality", label: "Modalidade", type: "select", half: true, options: [{ value: "bjj", label: "Jiu-jitsu" }, { value: "muay_thai", label: "Muay Thai" }, { value: "other", label: "Outro" }] },
    { name: "category", label: "Categoria / faixa", type: "text", half: true },
    { name: "weight_class", label: "Peso", type: "text", half: true, placeholder: "ex.: Pena (-70 kg)" },
    { name: "location", label: "Local", type: "text" },
    { name: "objectives", label: "Objetivos", type: "textarea" },
    { name: "result", label: "Resultado", type: "text", placeholder: "Preencha após o evento" },
    { name: "notes", label: "Observações", type: "textarea" },
  ];
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={rec ? "Editar competição" : "Nova competição"}
      fields={fields}
      initial={rec ? { ...rec } : { name: "", event_date: "", modality: "bjj", category: "", weight_class: "", location: "", objectives: "", result: "", notes: "" }}
      onSubmit={async (v) => {
        const payload = {
          name: v.name as string,
          event_date: v.event_date as string,
          modality: (v.modality as Competition["modality"]) || null,
          category: (v.category as string) || null,
          weight_class: (v.weight_class as string) || null,
          location: (v.location as string) || null,
          objectives: (v.objectives as string) || null,
          result: (v.result as string) || null,
          notes: (v.notes as string) || null,
        };
        if (rec) await m.update("competitions", rec.id, payload);
        else await m.insert("competitions", payload);
      }}
      onDelete={rec ? () => m.remove("competitions", rec.id) : undefined}
    />
  );
}
