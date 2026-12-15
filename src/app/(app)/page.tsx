"use client";
import { Activity, CalendarCheck, ChevronRight, Droplets, Dumbbell, Flame, Moon, Plus, Scale, Swords, Utensils } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { SERIES, StackedBars, TrendChart, SimpleLine, ChartEmpty } from "@/components/charts";
import { MeasurementSheet } from "@/components/forms/measurement-sheet";
import { PageHeader } from "@/components/layout/page-header";
import { PeriodPicker } from "@/components/period-picker";
import { RecoveryBadge } from "@/components/recovery-card";
import { useUi } from "@/components/ui/overlay";
import { Select } from "@/components/ui/form";
import { Badge, Button, Card, CardTitle, ErrorState, InfoNote, PageLoading, ProgressRing, SectionTitle, SourceBadge, Stat } from "@/components/ui/primitives";
import { bodyFatProgress, derivedTargetWeight, latestMetric, leanMass, metricPoints, weightSummary } from "@/lib/analytics/body";
import { consistencyLevel, currentStreak, loggedDays, strengthAdherence } from "@/lib/analytics/consistency";
import { waterByDay } from "@/lib/analytics/nutrition";
import { assessRecovery } from "@/lib/analytics/recovery";
import { mean, nonNull } from "@/lib/analytics/stats";
import { exerciseHistory, loadEntries, loadSummary, weeklyFrequency } from "@/lib/analytics/training";
import { useDataset, useMutate, useUnits, useUpdateProfile } from "@/lib/data/hooks";
import { activatePlanBData, planBActive, planBBaselineRegistered, planBConfirmMessage } from "@/lib/plan-b";
import { addDays, dateRange, diffDays, formatDate, startOfWeek, today, weekday } from "@/lib/dates";
import { EVENT_KIND_LABELS } from "@/lib/labels";
import { PLAN_B, dayPlanFor, dayRange } from "@/lib/meal-plan";
import { usePeriod } from "@/lib/period";
import { useSignedUrls } from "@/lib/photos";
import { cmTo, fmtNum, kgTo } from "@/lib/units";

export default function DashboardPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const u = useUnits();
  const [period, setPeriod] = usePeriod();
  const [weightOpen, setWeightOpen] = useState(false);
  const [exerciseId, setExerciseId] = useState<string>("");
  const m = useMutate();
  const { toast, confirm } = useUi();
  const updateProfile = useUpdateProfile();
  const [planBBusy, setPlanBBusy] = useState(false);
  const t = today();

  const a = useMemo(() => {
    if (!ds) return null;
    const { from, to } = period;
    const ws = weightSummary(ds.measurements, t);
    const load = loadSummary(loadEntries(ds.sessions, ds.fights, ds.cardio), t);
    const recovery = assessRecovery(ds.recovery, ds.profile, load, ds.fights, t);
    const days = loggedDays(ds);
    const last30 = dateRange(addDays(t, -29), t).filter((d) => days.has(d)).length;
    const weekStart = startOfWeek(t);
    const periodDays = diffDays(from, to) + 1;
    const fightsInPeriod = ds.fights.filter((f) => f.performed_on >= from && f.performed_on <= to);
    const sleepVals = nonNull(ds.recovery.filter((r) => r.logged_on >= from && r.logged_on <= to).map((r) => r.sleep_hours)).map(Number);
    const lean = leanMass(ds.measurements);
    const bf = bodyFatProgress(ds.measurements, ds.profile);
    const water = waterByDay(ds.water);
    return {
      ws,
      load,
      recovery,
      streak: currentStreak(days, t),
      pct30: (last30 / 30) * 100,
      level: consistencyLevel((last30 / 30) * 100),
      weekStrength: ds.sessions.filter((s) => s.performed_on >= weekStart && s.performed_on <= t).length,
      weekFights: ds.fights.filter((s) => s.performed_on >= weekStart && s.performed_on <= t).length,
      weekCardio: ds.cardio.filter((s) => s.performed_on >= weekStart && s.performed_on <= t).length,
      adherence: strengthAdherence(ds, from, to),
      fightsPerWeek: (fightsInPeriod.length / periodDays) * 7,
      fightHours: fightsInPeriod.reduce((s, f) => s + f.duration_min, 0) / 60,
      sleepAvg: mean(sleepVals),
      sleepN: sleepVals.length,
      waist: latestMetric(ds.measurements, "waist"),
      bfLatest: latestMetric(ds.measurements, "body_fat"),
      lean,
      bf,
      derivedTarget: derivedTargetWeight(lean, ds.profile?.target_body_fat_pct ?? null),
      water,
      freq: weeklyFrequency(ds.sessions, ds.fights, ds.cardio, from, to),
    };
  }, [ds, period, t]);

  const frontPhotos = useMemo(() => (ds?.photos ?? []).filter((p) => p.pose === "front").sort((x, y) => x.taken_on.localeCompare(y.taken_on)), [ds]);
  const photoSample = useMemo(() => {
    if (frontPhotos.length <= 4) return frontPhotos;
    const idx = [0, Math.floor(frontPhotos.length / 3), Math.floor((2 * frontPhotos.length) / 3), frontPhotos.length - 1];
    return [...new Set(idx)].map((i) => frontPhotos[i]);
  }, [frontPhotos]);
  const signed = useSignedUrls(photoSample.map((p) => p.storage_path));

  if (isLoading) return <PageLoading />;
  if (error || !ds || !a) return <ErrorState error={error} onRetry={refetch} />;

  const p = ds.profile;
  const { from, to } = period;
  const dayN = p ? diffDays(p.plan_start_date, t) + 1 : 0;
  const planDays = p ? diffDays(p.plan_start_date, addDays(p.plan_start_date, p.plan_months * 30)) : 0;

  // ---------- séries para gráficos ----------
  const weightPts = metricPoints(ds.measurements, "weight").filter((x) => x.date >= from && x.date <= to);
  const maByDate = new Map(a.ws.moving.map((x) => [x.date, x.value]));
  const weightData = weightPts.map((x) => ({ date: x.date, value: kgTo(x.value, u.weight), avg: maByDate.has(x.date) ? kgTo(maByDate.get(x.date)!, u.weight) : null }));
  const waistData = metricPoints(ds.measurements, "waist").filter((x) => x.date >= from && x.date <= to).map((x) => ({ date: x.date, value: cmTo(x.value, u.length) }));
  const bfData = ds.measurements
    .filter((x) => x.metric === "body_fat" && x.measured_on >= from && x.measured_on <= to)
    .sort((x, y) => x.measured_on.localeCompare(y.measured_on))
    .map((x) => ({ date: x.measured_on, value: x.is_estimate ? null : Number(x.value), estimate: x.is_estimate ? Number(x.value) : null }));

  const exercisesWithData = ds.exercises.filter((e) => ds.sets.some((s) => s.exercise_id === e.id && s.weight_kg));
  const exId = exerciseId || exercisesWithData[0]?.id || "";
  const exHist = exId ? exerciseHistory(exId, ds.sets, ds.sessions).filter((h) => h.date >= from && h.date <= to) : [];
  const exData = exHist.map((h) => ({ date: h.date, value: h.bestE1rm !== null ? kgTo(h.bestE1rm, u.weight) : null }));

  const freqData = a.freq.map((w) => ({ x: w.week, strength: w.strength, bjj: w.bjj, muay_thai: w.muay_thai, cardio: w.cardio }));

  // ---------- resumo do dia ----------
  const todayDow = weekday(t);
  const plannedTemplates = ds.templates.filter((x) => x.active && x.weekday === todayDow);
  const todayEvents = ds.events.filter((e) => e.event_date === t);
  const doneToday = [
    ...ds.sessions.filter((s) => s.performed_on === t).map((s) => ({ id: s.id, label: s.name, icon: Dumbbell })),
    ...ds.fights.filter((s) => s.performed_on === t).map((s) => ({ id: s.id, label: `${s.modality === "bjj" ? "Jiu-jitsu" : "Muay Thai"} · ${s.duration_min} min`, icon: Swords })),
    ...ds.cardio.filter((s) => s.performed_on === t).map((s) => ({ id: s.id, label: `Cardio · ${s.duration_min} min`, icon: Activity })),
  ];
  const waterToday = a.water.get(t) ?? 0;
  const sleepToday = ds.recovery.find((r) => r.logged_on === t) ?? ds.recovery.find((r) => r.logged_on === addDays(t, -1));
  const checkinToday = ds.checkins.find((c) => c.checkin_on === t);

  const activatePlanB = async () => {
    if (!(await confirm({ title: "Registrar e ativar o Plano B?", message: planBConfirmMessage(ds), confirmLabel: "Registrar" }))) return;
    setPlanBBusy(true);
    try {
      await activatePlanBData(ds, m, updateProfile.mutateAsync);
      toast("Medição registrada e Plano B ativado");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    } finally {
      setPlanBBusy(false);
    }
  };

  const addWater = async (ml: number) => {
    try {
      await m.insert("water_logs", { logged_on: t, amount_ml: ml, logged_at: new Date().toISOString(), notes: null });
      toast(`+${ml} ml registrados`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  const weightDelta = a.ws.avg7.value !== null && a.ws.avg7Prev.value !== null && a.ws.avg7.n >= 3 && a.ws.avg7Prev.n >= 3 ? a.ws.avg7.value - a.ws.avg7Prev.value : null;
  const targetWeight = p?.target_weight_kg ?? null;

  return (
    <div className="space-y-4">
      <PageHeader
        title={p?.display_name ? `Olá, ${p.display_name.split(" ")[0]}` : "Dashboard"}
        subtitle={p ? `Dia ${Math.max(dayN, 1)} de ~${planDays} · Cardápio de 8 semanas` : undefined}
        action={<RecoveryBadge status={a.recovery.status} />}
      />

      {!planBActive(ds) ? (
        <Card className="border-accent/40 bg-accent-soft/30">
          <p className="text-sm font-semibold">{planBBaselineRegistered(ds) ? "Ativar o Plano B" : "Registrar sua medição e ativar o Plano B"}</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            {planBBaselineRegistered(ds)
              ? "Medição real já registrada. "
              : `${fmtNum(PLAN_B.baselineWeightKg)} kg · ${fmtNum(PLAN_B.baselineBodyFatPct)}% de gordura (${PLAN_B.baselineMethod}, ${formatDate(PLAN_B.baselineDate, { withYear: true })}). `}
            Meta: ~{PLAN_B.weightTargetKg} kg até {formatDate(PLAN_B.weightDueDate, { withYear: true })} e ~{PLAN_B.bodyFatTargetPct}% de gordura até março.
          </p>
          <Button size="sm" className="mt-3" loading={planBBusy} onClick={activatePlanB}>
            {planBBaselineRegistered(ds) ? "Ativar Plano B" : "Registrar e ativar"}
          </Button>
        </Card>
      ) : null}

      {p && !p.onboarding_reviewed && (
        <InfoNote tone="yellow">
          Seu perfil foi criado com os dados de referência do briefing (165 cm, ~65 kg estimado, ~20% de gordura estimado). Eles são estimativas.{" "}
          <Link href="/settings" className="font-semibold underline">
            Revise e confirme
          </Link>
          .
        </InfoNote>
      )}

      {/* Ações rápidas */}
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
        <QuickAction icon={Scale} label="Peso" onClick={() => setWeightOpen(true)} />
        <QuickAction icon={Dumbbell} label="Treino" href="/strength" />
        <QuickAction icon={Swords} label="Luta" href="/fights?new=1" />
        <QuickAction icon={Utensils} label="Cardápio" href="/nutrition" />
        <QuickAction icon={Moon} label="Sono" href="/recovery?new=1" />
        <QuickAction icon={CalendarCheck} label="Check-in" href="/checkins" />
      </div>

      {/* Resumo do dia */}
      <Card>
        <CardTitle action={<span className="text-xs text-subtle">{formatDate(t, { withWeekday: true })}</span>}>Hoje</CardTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-wide text-subtle">Programado</p>
            {plannedTemplates.length === 0 && todayEvents.length === 0 ? (
              <p className="text-sm text-muted">Nenhum treino programado{ds.templates.length ? " — dia de descanso da musculação." : "."}</p>
            ) : (
              <ul className="space-y-1.5">
                {plannedTemplates.map((tp) => {
                  const done = ds.sessions.some((s) => s.performed_on === t && s.template_id === tp.id);
                  return (
                    <li key={tp.id} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <Dumbbell className="h-4 w-4 text-muted" /> {tp.name}
                      </span>
                      {done ? (
                        <Badge tone="green">Concluído</Badge>
                      ) : (
                        <Link href={`/strength/workout?template=${tp.id}`} className="text-xs font-medium text-accent">
                          Iniciar
                        </Link>
                      )}
                    </li>
                  );
                })}
                {todayEvents.map((e) => (
                  <li key={e.id} className="flex items-center justify-between text-sm">
                    <span>
                      {e.title} <span className="text-xs text-subtle">· {EVENT_KIND_LABELS[e.kind]}</span>
                    </span>
                    {e.completed && <Badge tone="green">Feito</Badge>}
                  </li>
                ))}
              </ul>
            )}
            <p className="pt-1 text-[11px] font-medium uppercase tracking-wide text-subtle">Concluído</p>
            {doneToday.length ? (
              <ul className="space-y-1">
                {doneToday.map((d) => (
                  <li key={d.id} className="flex items-center gap-2 text-sm">
                    <d.icon className="h-4 w-4 text-accent" /> {d.label}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nenhum treino registrado hoje.</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link href="/nutrition" className="col-span-2 flex items-center gap-3 rounded-xl bg-surface-2 p-2.5">
              <Utensils className="h-4 w-4 shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] text-subtle">Cardápio de hoje</span>
                <span className="block truncate text-sm">
                  {dayPlanFor(todayDow).label} · ~{Math.round(dayRange(dayPlanFor(todayDow)).kcal[0] / 50) * 50}–{Math.round(dayRange(dayPlanFor(todayDow)).kcal[1] / 50) * 50} kcal
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-subtle" />
            </Link>
            <div className="rounded-xl bg-surface-2 p-2.5">
              <div className="flex items-center justify-between text-[11px] text-subtle">
                Água <Droplets className="h-3.5 w-3.5" />
              </div>
              <div className="tabular text-lg font-semibold">{waterToday ? `${(waterToday / 1000).toFixed(2)} L` : "—"}</div>
              <div className="mt-1 flex gap-1">
                <button onClick={() => addWater(250)} className="flex-1 rounded-md bg-surface-3 py-1 text-[11px] font-medium hover:bg-accent-soft hover:text-accent">
                  +250
                </button>
                <button onClick={() => addWater(500)} className="flex-1 rounded-md bg-surface-3 py-1 text-[11px] font-medium hover:bg-accent-soft hover:text-accent">
                  +500
                </button>
              </div>
            </div>
            <MiniMetric label="Sono" value={sleepToday?.sleep_hours ? `${fmtNum(Number(sleepToday.sleep_hours))} h` : "—"} sub={sleepToday ? `registro de ${formatDate(sleepToday.logged_on)}` : "não registrado"} href="/recovery" />
          </div>
        </div>
        <Link href="/checkins" className="mt-3 flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2.5 text-sm">
          <span className="truncate text-muted">{checkinToday?.notes ? `“${checkinToday.notes}”` : "Adicionar observações do dia (check-in)"}</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-subtle" />
        </Link>
      </Card>

      {/* Recuperação */}
      <Link href="/recovery" className="block">
        <Card className="flex items-center gap-3">
          <RecoveryDot status={a.recovery.status} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{a.recovery.status === "insufficient" ? "Recuperação: dados insuficientes" : `Recuperação: ${a.recovery.title}`}</p>
            <p className="truncate text-xs text-muted">{a.recovery.summary}</p>
          </div>
          <ChevronRight className="h-4 w-4 text-subtle" />
        </Card>
      </Link>

      <SectionTitle>Período de análise</SectionTitle>
      <PeriodPicker period={period} onChange={setPeriod} />

      {/* Indicadores principais */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Peso atual"
          value={a.ws.latest ? fmtNum(kgTo(a.ws.latest.value, u.weight)) : "—"}
          unit={a.ws.latest ? u.weight : undefined}
          badge={a.ws.latest && <SourceBadge estimate={a.ws.latest.isEstimate} />}
          sub={a.ws.latest ? formatDate(a.ws.latest.date, { withYear: true }) : "Sem registros"}
        />
        <Stat
          label="Média 7 dias"
          value={a.ws.avg7.n >= 3 ? fmtNum(kgTo(a.ws.avg7.value!, u.weight)) : "—"}
          unit={a.ws.avg7.n >= 3 ? u.weight : undefined}
          sub={
            a.ws.avg7.n < 3
              ? `${a.ws.avg7.n}/3 pesagens na semana`
              : weightDelta !== null
                ? `${weightDelta >= 0 ? "+" : ""}${fmtNum(kgTo(weightDelta, u.weight))} ${u.weight} vs. semana anterior`
                : `${a.ws.avg7.n} pesagens`
          }
        />
        <Stat
          label="Gordura corporal"
          value={a.bfLatest ? fmtNum(a.bfLatest.value) : "—"}
          unit={a.bfLatest ? "%" : undefined}
          badge={a.bfLatest && <SourceBadge estimate={a.bfLatest.isEstimate} />}
          sub={a.bfLatest?.method ?? "Sem registro"}
        />
        <Stat label="Cintura" value={a.waist ? fmtNum(cmTo(a.waist.value, u.length)) : "—"} unit={a.waist ? u.length : undefined} badge={a.waist && <SourceBadge estimate={a.waist.isEstimate} />} sub={a.waist ? formatDate(a.waist.date, { withYear: true }) : "Ainda não medida"} />
        <Stat
          label="Massa magra"
          value={a.lean ? fmtNum(kgTo(a.lean.value, u.weight)) : "—"}
          unit={a.lean ? u.weight : undefined}
          badge={a.lean && <SourceBadge estimate />}
          sub={a.lean ? "peso × (1 − % gordura medida)" : "Requer peso e % de gordura medidos"}
        />
        <Stat
          label="Meta de peso"
          value={targetWeight ? fmtNum(kgTo(targetWeight, u.weight)) : a.derivedTarget ? `~${fmtNum(kgTo(a.derivedTarget, u.weight))}` : "—"}
          unit={targetWeight || a.derivedTarget ? u.weight : undefined}
          badge={!targetWeight && a.derivedTarget ? <SourceBadge estimate /> : undefined}
          sub={targetWeight ? "definida por você" : a.derivedTarget ? `mantendo massa magra a ${p?.target_body_fat_pct}%` : "Não definida"}
        />
        <Card className="col-span-2 flex items-center gap-4 p-3.5">
          <ProgressRing value={a.bf.pct} size={72}>
            <span className="tabular text-sm font-semibold">{a.bf.pct !== null ? `${Math.round(a.bf.pct)}%` : "—"}</span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-subtle">Progresso rumo a {p?.target_body_fat_pct ?? 15}%</p>
            <p className="text-sm">
              {a.bf.start !== null ? `${fmtNum(a.bf.start)}%` : "—"} → {a.bf.current !== null ? `${fmtNum(a.bf.current)}%` : "—"} → {a.bf.target ?? "—"}%
            </p>
            <p className="mt-0.5 text-[11px] leading-4 text-muted">{a.bf.note}</p>
          </div>
        </Card>
        <Stat label="Treinos na semana" value={a.weekStrength + a.weekFights + a.weekCardio} sub={`${a.weekStrength} musculação · ${a.weekFights} luta · ${a.weekCardio} cardio`} />
        <Stat
          label="Musculação"
          value={a.adherence.pct !== null ? `${Math.round(a.adherence.pct)}%` : "—"}
          sub={a.adherence.planned ? `${a.adherence.done}/${a.adherence.planned} planejados no período` : "Sem rotina planejada"}
          tone={a.adherence.pct === null ? undefined : a.adherence.pct >= 75 ? "green" : a.adherence.pct >= 50 ? "yellow" : undefined}
        />
        <Stat label="Lutas" value={fmtNum(a.fightsPerWeek)} unit="/sem" sub={`${fmtNum(a.fightHours)} h no período`} />
        <Stat label="Sono médio" value={a.sleepAvg !== null ? fmtNum(a.sleepAvg) : "—"} unit={a.sleepAvg !== null ? "h" : undefined} sub={`${a.sleepN} registro(s) no período`} tone={a.sleepAvg === null ? undefined : a.sleepAvg >= 7 ? "green" : "yellow"} />
        <Card className="col-span-2 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wide text-subtle">Consistência · 30 dias</span>
            <Link href="/achievements" className="text-xs text-accent">
              Conquistas
            </Link>
          </div>
          <div className="mt-1 flex items-end gap-3">
            <span className="tabular text-2xl font-semibold">{Math.round(a.pct30)}%</span>
            <span className="pb-1 text-xs text-muted">
              Nível {a.level.level} · {a.level.name}
            </span>
            <span className="ml-auto flex items-center gap-1 pb-1 text-xs text-muted">
              <Flame className="h-3.5 w-3.5 text-warn" /> {a.streak} dia(s) seguidos
            </span>
          </div>
          <ConsistencyStrip ds={ds} />
        </Card>
      </div>

      {/* Gráficos */}
      <SectionTitle>Evolução</SectionTitle>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardTitle action={<Button size="sm" variant="ghost" onClick={() => setWeightOpen(true)}><Plus className="h-3.5 w-3.5" /> Peso</Button>}>Peso</CardTitle>
          <TrendChart data={weightData} unit={u.weight} target={targetWeight ? kgTo(targetWeight, u.weight) : null} empty="Nenhuma pesagem real no período. Estimativas não aparecem no gráfico de tendência." />
          <p className="mt-2 text-[11px] leading-4 text-subtle">{a.ws.trend.status === "insufficient" ? a.ws.trend.reason : `Tendência: ${fmtNum(kgTo(a.ws.trend.perWeek!, u.weight), 2)} ${u.weight}/semana. ${a.ws.trend.reason}`}</p>
        </Card>
        <Card>
          <CardTitle>Cintura</CardTitle>
          <TrendChart data={waistData} unit={u.length} empty="A circunferência abdominal ainda não foi medida neste período." />
        </Card>
        <Card>
          <CardTitle>Gordura corporal</CardTitle>
          <TrendChart data={bfData} unit="%" target={p?.target_body_fat_pct ?? null} targetLabel={`Meta ${p?.target_body_fat_pct ?? ""}%`} minPoints={0} empty="Sem registros no período." />
        </Card>
        <Card>
          <CardTitle
            action={
              exercisesWithData.length > 0 && (
                <Select value={exId} onChange={(e) => setExerciseId(e.target.value)} className="h-8 w-40 text-xs">
                  {exercisesWithData.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </Select>
              )
            }
          >
            Cargas (1RM estimado)
          </CardTitle>
          {exercisesWithData.length ? <SimpleLine data={exData} unit={u.weight} name="1RM estimado" /> : <ChartEmpty>Registre treinos com carga para ver a evolução.</ChartEmpty>}
        </Card>
        <Card>
          <CardTitle>Frequência semanal</CardTitle>
          <StackedBars
            data={freqData}
            series={[
              { key: "strength", name: "Musculação", color: SERIES.strength },
              { key: "bjj", name: "Jiu-jitsu", color: SERIES.bjj },
              { key: "muay_thai", name: "Muay Thai", color: SERIES.muay_thai },
              { key: "cardio", name: "Cardio", color: SERIES.cardio },
            ]}
            xFormatter={(w) => `sem ${formatDate(w)}`}
          />
        </Card>
        <Card>
          <CardTitle action={<Link href="/body/photos" className="text-xs text-accent">Ver todas</Link>}>Fotos (frente)</CardTitle>
          {photoSample.length ? (
            <div className="grid grid-cols-4 gap-2">
              {photoSample.map((ph) => (
                <div key={ph.id} className="overflow-hidden rounded-lg bg-surface-2">
                  <div className="aspect-[3/4] bg-surface-3">
                    {signed.data?.[ph.storage_path] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={signed.data[ph.storage_path]} alt={`Frente ${ph.taken_on}`} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <p className="py-1 text-center text-[10px] text-muted">{formatDate(ph.taken_on)}</p>
                </div>
              ))}
            </div>
          ) : (
            <ChartEmpty>Nenhuma foto de frente enviada ainda.</ChartEmpty>
          )}
        </Card>
      </div>

      <MeasurementSheet open={weightOpen} onClose={() => setWeightOpen(false)} metric="weight" />
    </div>
  );
}

function QuickAction({ icon: Icon, label, href, onClick }: { icon: typeof Scale; label: string; href?: string; onClick?: () => void }) {
  const cls = "flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-medium text-fg hover:border-accent/40";
  const inner = (
    <>
      <Icon className="h-4 w-4 text-accent" />
      {label}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  ) : (
    <button onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

function MiniMetric({ label, value, sub, href, tone }: { label: string; value: string; sub: string; href: string; tone?: "green" }) {
  return (
    <Link href={href} className="rounded-xl bg-surface-2 p-2.5">
      <div className="text-[11px] text-subtle">{label}</div>
      <div className={`tabular text-lg font-semibold ${tone === "green" ? "text-accent" : ""}`}>{value}</div>
      <div className="truncate text-[10px] text-muted">{sub}</div>
    </Link>
  );
}

function RecoveryDot({ status }: { status: string }) {
  const c = status === "green" ? "bg-accent" : status === "yellow" ? "bg-warn" : status === "red" ? "bg-danger" : "bg-surface-3";
  return <span className={`h-3 w-3 shrink-0 rounded-full ${c} ${status !== "insufficient" ? "shadow-[0_0_12px_currentColor]" : ""}`} />;
}

function ConsistencyStrip({ ds }: { ds: NonNullable<ReturnType<typeof useDataset>["data"]> }) {
  const days = loggedDays(ds);
  const t = today();
  const list = dateRange(addDays(t, -29), t);
  return (
    <div className="mt-2 flex gap-[3px]" aria-label="Dias com registro nos últimos 30 dias">
      {list.map((d) => (
        <div key={d} title={`${formatDate(d)}${days.has(d) ? " · registrado" : ""}`} className={`h-5 flex-1 rounded-[3px] ${days.has(d) ? "bg-accent" : "bg-surface-3"}`} />
      ))}
    </div>
  );
}

