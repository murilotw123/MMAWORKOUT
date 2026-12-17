"use client";
import { ChevronRight, Dumbbell, ListChecks, Play, Plus, Settings2, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { PageHeader, TrainingTabs } from "@/components/layout/page-header";
import { Badge, Card, CardTitle, EmptyState, ErrorState, InfoNote, LinkButton, PageLoading, SectionTitle, Stat } from "@/components/ui/primitives";
import { assessRecovery } from "@/lib/analytics/recovery";
import { exerciseHistory, loadEntries, loadSummary, strengthProgress, weeklySetsByMuscle } from "@/lib/analytics/training";
import { strengthAdherence } from "@/lib/analytics/consistency";
import { useDataset } from "@/lib/data/hooks";
import { WEEKDAYS_LONG, addDays, formatDate, relativeDay, startOfWeek, today, weekday } from "@/lib/dates";
import { BASIC_STRENGTH_ROUTINE } from "@/lib/routines";
import { fmtNum } from "@/lib/units";

export default function StrengthPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const t = today();

  const a = useMemo(() => {
    if (!ds) return null;
    const load = loadSummary(loadEntries(ds.sessions, ds.fights, ds.cardio), t);
    const recovery = assessRecovery(ds.recovery, ds.profile, load, ds.fights, t);
    const progress = ds.exercises
      .filter((e) => !e.archived)
      .map((e) => {
        const hist = exerciseHistory(e.id, ds.sets, ds.sessions);
        return { ex: e, hist, p: strengthProgress(hist) };
      })
      .filter((x) => x.hist.length > 0);
    return {
      load,
      recovery,
      progress,
      muscle: weeklySetsByMuscle(ds.sets, ds.sessions, ds.exercises, t),
      adherence: strengthAdherence(ds, startOfWeek(t), t),
      last28: ds.sessions.filter((s) => s.performed_on >= addDays(t, -27)).length,
    };
  }, [ds, t]);

  if (isLoading) return <PageLoading />;
  if (error || !ds || !a) return <ErrorState error={error} onRetry={refetch} />;

  const templates = [...ds.templates].sort((x, y) => (x.weekday === null ? 9 : (x.weekday + 6) % 7) - (y.weekday === null ? 9 : (y.weekday + 6) % 7) || x.position - y.position);
  const todays = templates.filter((tp) => tp.active && tp.weekday === weekday(t));
  const sessions = [...ds.sessions].sort((x, y) => y.performed_on.localeCompare(x.performed_on) || y.created_at.localeCompare(x.created_at));
  const tplCount = (id: string) => ds.templateExercises.filter((te) => te.template_id === id).length;
  const setsCount = (sid: string) => ds.sets.filter((s) => s.session_id === sid && !s.is_warmup).length;
  const improving = a.progress.filter((x) => x.p.status === "improving");
  const stagnant = a.progress.filter((x) => x.p.status === "stagnant" || x.p.status === "declining");

  return (
    <div>
      <PageHeader
        title="Treinos"
        subtitle="Musculação planejada em harmonia com as lutas."
        action={
          <LinkButton href="/strength/workout" variant="primary" size="sm">
            <Plus className="h-4 w-4" /> Treino livre
          </LinkButton>
        }
      />
      <TrainingTabs />

      {!ds.templates.some((t) => t.name === BASIC_STRENGTH_ROUTINE[0].name) && (
        <Link href="/strength/routine" className="mb-3 flex items-center gap-3 rounded-2xl border border-accent/30 bg-accent-soft/40 px-4 py-3">
          <Sparkles className="h-5 w-5 shrink-0 text-accent" />
          <span className="flex-1 text-sm">
            <span className="font-semibold">Nova rotina: Força Básica para Lutadores</span>
            <span className="block text-xs text-muted">Agachamento, supino, terra, barras e remadas · com vídeos</span>
          </span>
          <ChevronRight className="h-4 w-4 text-subtle" />
        </Link>
      )}

      {todays.length > 0 ? (
        todays.map((tp) => {
          const done = ds.sessions.find((s) => s.performed_on === t && s.template_id === tp.id);
          return (
            <Card key={tp.id} className="mb-3 flex items-center gap-4 border-accent/30 bg-gradient-to-br from-accent/10 to-transparent">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15">
                <Dumbbell className="h-6 w-6 text-accent" />
              </div>
              <div className="flex-1">
                <p className="text-[11px] uppercase tracking-wide text-subtle">Hoje · {WEEKDAYS_LONG[weekday(t)]}</p>
                <p className="text-lg font-semibold">{tp.name}</p>
                <p className="text-xs text-muted">{tplCount(tp.id)} exercícios</p>
              </div>
              {done ? (
                <LinkButton href={`/strength/workout?id=${done.id}`} size="sm">
                  Concluído · ver
                </LinkButton>
              ) : (
                <LinkButton href={`/strength/workout?template=${tp.id}`} variant="primary" size="sm">
                  <Play className="h-4 w-4" /> Iniciar
                </LinkButton>
              )}
            </Card>
          );
        })
      ) : (
        <Card className="mb-3">
          <p className="text-sm font-medium">Sem musculação planejada para hoje</p>
          <p className="text-xs text-muted">Dias sem treino fazem parte do plano. Com 5+ sessões de luta por semana, descanso também é treino.</p>
        </Card>
      )}

      {a.recovery.status === "red" && (
        <div className="mb-3">
          <InfoNote tone="red">Recuperação em vermelho: priorize manter cargas, reduzir séries ou descansar. As sugestões de progressão ficam suspensas.</InfoNote>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Semana" value={`${a.adherence.done}/${a.adherence.planned || "—"}`} sub="treinos planejados feitos" tone={a.adherence.planned && a.adherence.done >= a.adherence.planned ? "green" : undefined} />
        <Stat label="Últimos 28 dias" value={a.last28} sub="sessões de musculação" />
        <Stat label="Carga total 7d" value={fmtNum(a.load.hours7)} unit="h" sub={`${a.load.sessions7} sessões · ${a.load.restDays7} dia(s) de descanso`} />
        <Stat
          label="Carga vs. média"
          value={a.load.acwr !== null ? `${Math.round(a.load.acwr * 100)}%` : "—"}
          sub={a.load.status === "insufficient" ? "precisa de 21 dias de histórico" : a.load.status === "ok" ? "dentro do habitual" : a.load.status === "low" ? "abaixo do habitual" : "acima do habitual"}
          tone={a.load.status === "very_high" ? "red" : a.load.status === "high" ? "yellow" : a.load.status === "ok" ? "green" : undefined}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <LinkButton href="/strength/routine" variant="outline" className="justify-start">
          <Settings2 className="h-4 w-4" /> Editar rotina
        </LinkButton>
        <LinkButton href="/strength/exercises" variant="outline" className="justify-start">
          <ListChecks className="h-4 w-4" /> Exercícios e PRs
        </LinkButton>
      </div>

      <SectionTitle>Rotina semanal</SectionTitle>
      {templates.length === 0 ? (
        <EmptyState title="Nenhuma rotina cadastrada" action={<LinkButton href="/strength/routine" size="sm">Criar rotina</LinkButton>} />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {templates.map((tp) => (
            <Link key={tp.id} href={`/strength/workout?template=${tp.id}`} className="flex items-center justify-between rounded-2xl border border-line/60 bg-surface px-4 py-3">
              <div>
                <p className="text-sm font-medium">
                  {tp.name} {!tp.active && <Badge>inativa</Badge>}
                </p>
                <p className="text-xs text-muted">
                  {tp.weekday !== null ? WEEKDAYS_LONG[tp.weekday] : "Sem dia fixo"} · {tplCount(tp.id)} exercícios
                </p>
              </div>
              <Play className="h-4 w-4 text-accent" />
            </Link>
          ))}
        </div>
      )}

      <SectionTitle>Evolução de força</SectionTitle>
      {a.progress.length === 0 ? (
        <EmptyState title="Ainda sem dados de força" description="Registre ao menos 3 sessões de um exercício para identificar evolução, estagnação e recordes." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          <Card>
            <CardTitle icon={<TrendingUp className="h-4 w-4" />}>Evoluindo</CardTitle>
            {improving.length ? (
              improving.map((x) => (
                <Link key={x.ex.id} href={`/strength/exercises?id=${x.ex.id}`} className="flex justify-between py-1.5 text-sm">
                  {x.ex.name} <Badge tone="green">+{fmtNum(x.p.changePct)}%</Badge>
                </Link>
              ))
            ) : (
              <p className="text-xs text-muted">Nenhum exercício com evolução confirmada ainda.</p>
            )}
          </Card>
          <Card>
            <CardTitle icon={<TrendingDown className="h-4 w-4" />}>Sem evolução / em queda</CardTitle>
            {stagnant.length ? (
              stagnant.map((x) => (
                <Link key={x.ex.id} href={`/strength/exercises?id=${x.ex.id}`} className="block py-1.5">
                  <div className="flex justify-between text-sm">
                    {x.ex.name} <Badge tone={x.p.status === "declining" ? "red" : "yellow"}>{x.p.label}</Badge>
                  </div>
                  <p className="text-[11px] text-subtle">{x.p.detail}</p>
                </Link>
              ))
            ) : (
              <p className="text-xs text-muted">Nenhum exercício estagnado.</p>
            )}
          </Card>
        </div>
      )}

      <SectionTitle>Volume semanal por grupo (séries válidas, 7 dias)</SectionTitle>
      <Card>
        {a.muscle.length ? (
          <div className="space-y-2">
            {a.muscle.map((g) => (
              <div key={g.group} className="flex items-center gap-3 text-sm">
                <span className="w-36 truncate text-muted">{g.group}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
                  <div className={`h-full rounded-full ${g.sets > 16 ? "bg-warn" : "bg-accent"}`} style={{ width: `${Math.min(100, (g.sets / 20) * 100)}%` }} />
                </div>
                <span className="tabular w-8 text-right">{g.sets}</span>
              </div>
            ))}
            <p className="pt-2 text-[11px] leading-4 text-subtle">Com 5+ treinos de luta por semana, volumes moderados (≈ 8–14 séries/grupo) tendem a ser mais sustentáveis. Amarelo indica volume alto para o contexto — o app não incentiva aumentar volume automaticamente.</p>
          </div>
        ) : (
          <p className="text-sm text-muted">Sem séries registradas nos últimos 7 dias.</p>
        )}
      </Card>

      <SectionTitle>Sessões recentes</SectionTitle>
      {sessions.length === 0 ? (
        <EmptyState icon={<Dumbbell className="h-8 w-8" />} title="Nenhum treino registrado" description="Inicie o treino do dia ou um treino livre." />
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {sessions.slice(0, 30).map((s) => (
            <Link key={s.id} href={`/strength/workout?id=${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2/60">
              <div className="flex-1">
                <p className="text-sm font-medium">{s.name}</p>
                <p className="text-xs text-muted">
                  {setsCount(s.id)} séries{s.duration_min ? ` · ${s.duration_min} min` : ""}
                  {s.session_rpe ? ` · RPE ${s.session_rpe}` : ""}
                </p>
              </div>
              <span className="text-xs text-subtle" title={formatDate(s.performed_on, { withYear: true })}>
                {relativeDay(s.performed_on)}
              </span>
              <ChevronRight className="h-4 w-4 text-subtle" />
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}
