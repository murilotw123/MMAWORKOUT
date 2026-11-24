"use client";
import { Bot, ChevronLeft, ChevronRight, FileText, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { ReportView } from "@/components/report-view";
import { Input, Label, Scale, Textarea } from "@/components/ui/form";
import { Sheet, useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, CardTitle, EmptyState, ErrorState, InfoNote, PageLoading, SectionTitle, Segmented } from "@/components/ui/primitives";
import type { Dataset } from "@/lib/analytics/dataset";
import { nutritionByDay, waterByDay } from "@/lib/analytics/nutrition";
import { buildReport, periodForKind, reportSummaryText, reportTitle } from "@/lib/analytics/reports";
import { useDataset, useMutate, useUnits } from "@/lib/data/hooks";
import { addDays, formatDate, relativeDay, today } from "@/lib/dates";
import { REPORT_KIND_LABELS } from "@/lib/labels";
import type { Report, ReportKind } from "@/lib/types";
import { fmtNum, inputToCanonical, kgTo, round } from "@/lib/units";

export default function CheckinsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Checkins />
    </Suspense>
  );
}

function Checkins() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const params = useSearchParams();
  const router = useRouter();
  const tab = params.get("tab") === "reports" || params.get("report") ? "reports" : "daily";

  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <div>
      <PageHeader title="Check-ins" subtitle="Registro diário e avaliações periódicas." />
      <Segmented
        value={tab}
        onChange={(v) => router.replace(v === "reports" ? "/checkins?tab=reports" : "/checkins")}
        className="mb-4"
        options={[
          { value: "daily", label: "Check-in diário" },
          { value: "reports", label: "Avaliações e relatórios" },
        ]}
      />
      {tab === "daily" ? <Daily ds={ds} /> : <Reports ds={ds} openId={params.get("report")} />}
    </div>
  );
}

function Daily({ ds }: { ds: Dataset }) {
  const u = useUnits();
  const m = useMutate();
  const { toast } = useUi();
  const [date, setDate] = useState(today());
  const checkin = ds.checkins.find((c) => c.checkin_on === date);
  const recovery = ds.recovery.find((r) => r.logged_on === date);
  const weightToday = ds.measurements.find((x) => x.metric === "weight" && x.measured_on === date && !x.is_estimate);
  const [form, setForm] = useState({ weight: "", sleep: "", sleepQuality: null as number | null, energy: null as number | null, mood: null as number | null, nutrition: null as number | null, notes: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({
      weight: "",
      sleep: recovery?.sleep_hours?.toString() ?? "",
      sleepQuality: recovery?.sleep_quality ?? null,
      energy: checkin?.energy ?? recovery?.wake_energy ?? null,
      mood: checkin?.mood ?? null,
      nutrition: checkin?.nutrition_quality ?? null,
      notes: checkin?.notes ?? "",
    });
  }, [date, checkin, recovery]);

  const n = nutritionByDay(ds.foodLogs.filter((f) => f.eaten_on === date)).get(date);
  const water = waterByDay(ds.water.filter((w) => w.logged_on === date)).get(date) ?? 0;
  const trainings = [
    ...ds.sessions.filter((s) => s.performed_on === date).map((s) => s.name),
    ...ds.fights.filter((s) => s.performed_on === date).map((s) => (s.modality === "bjj" ? "Jiu-jitsu" : "Muay Thai")),
    ...ds.cardio.filter((s) => s.performed_on === date).map(() => "Cardio"),
  ];

  const save = async () => {
    setBusy(true);
    try {
      if (form.weight) {
        const v = Number(form.weight.replace(",", "."));
        if (!Number.isFinite(v) || v <= 0) throw new Error("Peso inválido.");
        const kg = round(inputToCanonical("weight", v, "kg", u), 2);
        if (kg < 30 || kg > 250) throw new Error("Peso fora do intervalo esperado.");
        await m.insert("body_measurements", { measured_on: date, metric: "weight", value: kg, unit: "kg", method: "Balança (check-in diário)", is_estimate: false, notes: null, custom_name: null });
      }
      if (form.sleep || form.sleepQuality) {
        const s = form.sleep ? Number(form.sleep.replace(",", ".")) : null;
        if (s !== null && (!Number.isFinite(s) || s < 0 || s > 24)) throw new Error("Horas de sono inválidas.");
        if (recovery) await m.update("recovery_logs", recovery.id, { sleep_hours: s, sleep_quality: form.sleepQuality, wake_energy: recovery.wake_energy ?? form.energy });
        else await m.upsert("recovery_logs", { logged_on: date, sleep_hours: s, sleep_quality: form.sleepQuality, wake_energy: form.energy }, "user_id,logged_on");
      }
      await m.upsert("daily_checkins", { checkin_on: date, energy: form.energy, mood: form.mood, nutrition_quality: form.nutrition, notes: form.notes.trim() || null }, "user_id,checkin_on");
      toast("Check-in salvo");
      setForm((f) => ({ ...f, weight: "" }));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => setDate(addDays(date, -1))} aria-label="Dia anterior">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 text-center">
          <p className="text-sm font-semibold">{relativeDay(date)}</p>
          <p className="text-xs text-subtle">{formatDate(date, { withWeekday: true, withYear: true })}</p>
        </div>
        <Button variant="ghost" size="icon" disabled={date >= today()} onClick={() => setDate(addDays(date, 1))} aria-label="Próximo dia">
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
      {checkin && <Badge tone="green">Check-in já registrado — editar</Badge>}

      <Card className="space-y-4">
        <div>
          <Label htmlFor="ck-w">Peso ({u.weight}) — opcional</Label>
          <Input id="ck-w" inputMode="decimal" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} placeholder={weightToday ? `já registrado: ${fmtNum(kgTo(Number(weightToday.value), u.weight))}` : "ao acordar, em jejum"} />
          <p className="mt-1 text-[11px] text-subtle">Um peso isolado não indica tendência; o app usa a média de 7 dias.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="ck-s">Sono (h)</Label>
            <Input id="ck-s" inputMode="decimal" value={form.sleep} onChange={(e) => setForm({ ...form, sleep: e.target.value })} />
          </div>
          <div className="flex items-end">
            <Link href="/recovery?new=1" className="text-xs text-accent">
              Registro completo de recuperação →
            </Link>
          </div>
        </div>
        <div>
          <Label>Qualidade do sono</Label>
          <Scale value={form.sleepQuality} onChange={(v) => setForm({ ...form, sleepQuality: v })} lowLabel="péssima" highLabel="excelente" />
        </div>
        <div>
          <Label>Disposição</Label>
          <Scale value={form.energy} onChange={(v) => setForm({ ...form, energy: v })} lowLabel="baixa" highLabel="alta" />
        </div>
        <div>
          <Label>Humor</Label>
          <Scale value={form.mood} onChange={(v) => setForm({ ...form, mood: v })} lowLabel="ruim" highLabel="ótimo" />
        </div>
        <div>
          <Label>Como foi a alimentação (percepção)</Label>
          <Scale value={form.nutrition} onChange={(v) => setForm({ ...form, nutrition: v })} lowLabel="ruim" highLabel="ótima" />
        </div>
        <div>
          <Label htmlFor="ck-n">Observações do dia</Label>
          <Textarea id="ck-n" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Como se sentiu, dores, eventos, viagem..." />
        </div>
        <Button className="w-full" size="lg" onClick={save} loading={busy}>
          Salvar check-in
        </Button>
      </Card>

      <Card>
        <CardTitle>Resumo registrado do dia</CardTitle>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <Link href="/strength" className="rounded-xl bg-surface-2 p-3">
            <p className="text-[11px] text-subtle">Treinos</p>
            <p className="truncate">{trainings.length ? trainings.join(", ") : "—"}</p>
          </Link>
          <Link href="/nutrition" className="rounded-xl bg-surface-2 p-3">
            <p className="text-[11px] text-subtle">Alimentação</p>
            <p>{n ? `${Math.round(n.kcal)} kcal · ${Math.round(n.protein)} g prot.` : "não registrada"}</p>
          </Link>
          <Link href="/water" className="rounded-xl bg-surface-2 p-3">
            <p className="text-[11px] text-subtle">Água</p>
            <p>{water ? `${(water / 1000).toFixed(2)} L` : "—"}</p>
          </Link>
          <Link href="/recovery" className="rounded-xl bg-surface-2 p-3">
            <p className="text-[11px] text-subtle">Recuperação</p>
            <p>{recovery ? `${recovery.sleep_hours ?? "?"} h sono` : "—"}</p>
          </Link>
        </div>
      </Card>
    </div>
  );
}

const KINDS: { kind: ReportKind; desc: string }[] = [
  { kind: "weekly", desc: "Peso médio, treinos, horas de luta, proteína, calorias, sono, recuperação e cargas." },
  { kind: "15d", desc: "Peso médio, cintura, fotos, alimentação, desempenho, consistência e recuperação." },
  { kind: "30d", desc: "Relatório completo de evolução." },
  { kind: "90d", desc: "Compara o início do projeto com o momento atual." },
];

function Reports({ ds, openId }: { ds: Dataset; openId: string | null }) {
  const u = useUnits();
  const m = useMutate();
  const router = useRouter();
  const { toast, confirm } = useUi();
  const [custom, setCustom] = useState({ from: addDays(today(), -29), to: today() });
  const [busy, setBusy] = useState<string | null>(null);
  const reports = useMemo(() => [...ds.reports].sort((a, b) => b.created_at.localeCompare(a.created_at)), [ds.reports]);
  const open = openId ? ds.reports.find((r) => r.id === openId) : null;

  const generate = async (kind: ReportKind, from?: string, to?: string) => {
    const period = from && to ? { from, to } : periodForKind(kind);
    if (period.from > period.to) return toast("Período inválido.", "error");
    setBusy(kind);
    try {
      const metrics = buildReport(ds, kind, period.from, period.to);
      const rows = (await m.insert("reports", {
        kind,
        period_start: period.from,
        period_end: period.to,
        title: reportTitle(kind, period.from, period.to),
        metrics: metrics as unknown as Record<string, unknown>,
        summary: reportSummaryText(metrics),
        source: "auto",
      })) as Report[];
      toast("Relatório gerado e salvo no histórico");
      router.replace(`/checkins?report=${rows[0].id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    } finally {
      setBusy(null);
    }
  };

  const lastOf = (kind: ReportKind) => reports.find((r) => r.kind === kind);

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {KINDS.map(({ kind, desc }) => {
          const last = lastOf(kind);
          return (
            <Card key={kind} className="flex flex-col">
              <p className="font-semibold">{reportTitle(kind, "x", "x").split(" · ")[0]}</p>
              <p className="mt-1 flex-1 text-xs leading-5 text-muted">{desc}</p>
              {last && <p className="mt-2 text-[11px] text-subtle">Último: {formatDate(last.period_end, { withYear: true })}</p>}
              <Button size="sm" className="mt-3" onClick={() => generate(kind)} loading={busy === kind}>
                Gerar agora
              </Button>
            </Card>
          );
        })}
      </div>
      <Card>
        <CardTitle>Período personalizado</CardTitle>
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} aria-label="De" />
          <Input type="date" value={custom.to} min={custom.from} max={today()} onChange={(e) => setCustom({ ...custom, to: e.target.value })} aria-label="Até" />
        </div>
        <Button size="sm" variant="secondary" className="mt-3" onClick={() => generate("custom", custom.from, custom.to)} loading={busy === "custom"}>
          Gerar relatório
        </Button>
      </Card>
      <InfoNote>
        Para uma análise em linguagem natural, use o{" "}
        <Link href="/ai" className="font-semibold text-accent">
          Personal IA
        </Link>
        , que lê os mesmos dados e salva relatórios aqui.
      </InfoNote>

      <SectionTitle>Histórico de relatórios</SectionTitle>
      {reports.length === 0 ? (
        <EmptyState icon={<FileText className="h-8 w-8" />} title="Nenhum relatório ainda" description="Gere o primeiro check-in semanal." />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {reports.map((r) => (
            <button key={r.id} onClick={() => router.replace(`/checkins?report=${r.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/60">
              {r.source === "ai" ? <Bot className="h-4 w-4 text-info" /> : <FileText className="h-4 w-4 text-muted" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm">{r.title}</p>
                <p className="text-[11px] text-subtle">Gerado em {formatDate(r.created_at.slice(0, 10), { withYear: true })}</p>
              </div>
              <Badge tone={r.source === "ai" ? "blue" : "neutral"}>{REPORT_KIND_LABELS[r.kind]}</Badge>
            </button>
          ))}
        </Card>
      )}

      <Sheet
        open={!!open}
        onClose={() => router.replace("/checkins?tab=reports")}
        title={open?.title}
        wide
        footer={
          open && (
            <div className="flex gap-2">
              <Button
                variant="danger"
                onClick={async () => {
                  if (!(await confirm({ title: "Excluir relatório?", message: "O registro de auditoria manterá uma cópia.", confirmLabel: "Excluir", danger: true }))) return;
                  await m.remove("reports", open.id).then(() => toast("Relatório excluído")).catch((e) => toast(e.message, "error"));
                  router.replace("/checkins?tab=reports");
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              {open.source === "auto" && (
                <Link href={`/ai?report=${open.id}`} className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-surface-3 text-sm font-medium">
                  <Bot className="h-4 w-4" /> Pedir análise à IA
                </Link>
              )}
            </div>
          )
        }
      >
        {open && <ReportView report={open} u={u} />}
      </Sheet>
    </div>
  );
}
