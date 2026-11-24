"use client";
import { Droplets, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { SERIES, StackedBars } from "@/components/charts";
import { PageHeader } from "@/components/layout/page-header";
import { Input, Label } from "@/components/ui/form";
import { useUi } from "@/components/ui/overlay";
import { Button, Card, CardTitle, ErrorState, InfoNote, PageLoading, ProgressRing, SectionTitle, Stat } from "@/components/ui/primitives";
import { waterByDay } from "@/lib/analytics/nutrition";
import { mean } from "@/lib/analytics/stats";
import { useDataset, useMutate, useUpdateProfile } from "@/lib/data/hooks";
import { addDays, dateRange, formatDate, today } from "@/lib/dates";

const DEFAULT_VOLUMES = [200, 300, 500, 750];

export default function WaterPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const m = useMutate();
  const updateProfile = useUpdateProfile();
  const { toast } = useUi();
  const [volumes, setVolumes] = useState<number[]>(DEFAULT_VOLUMES);
  const [custom, setCustom] = useState("");
  const [targetInput, setTargetInput] = useState("");
  const [editingTarget, setEditingTarget] = useState(false);
  const t = today();

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("p15-water-volumes") ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(v) && v.length) setVolumes(v);
    } catch {}
  }, []);
  const saveVolumes = (v: number[]) => {
    setVolumes(v);
    try {
      localStorage.setItem("p15-water-volumes", JSON.stringify(v));
    } catch {}
  };

  const a = useMemo(() => {
    if (!ds) return null;
    const byDay = waterByDay(ds.water);
    const fightDays = new Set(ds.fights.map((f) => f.performed_on));
    const days = dateRange(addDays(t, -13), t);
    const last30 = dateRange(addDays(t, -29), t).filter((d) => byDay.has(d));
    return {
      today: byDay.get(t) ?? 0,
      chart: days.map((d) => ({ x: d, fight: fightDays.has(d) ? byDay.get(d) ?? 0 : 0, normal: fightDays.has(d) ? 0 : byDay.get(d) ?? 0 })),
      avgFight: mean(last30.filter((d) => fightDays.has(d)).map((d) => byDay.get(d)!)),
      avgRest: mean(last30.filter((d) => !fightDays.has(d)).map((d) => byDay.get(d)!)),
      daysLogged: last30.length,
      isFightDay: fightDays.has(t),
    };
  }, [ds, t]);

  if (isLoading) return <PageLoading />;
  if (error || !ds || !a) return <ErrorState error={error} onRetry={refetch} />;
  const target = ds.profile?.water_target_ml ?? null;
  const entries = ds.water.filter((w) => w.logged_on === t).sort((x, y) => y.logged_at.localeCompare(x.logged_at));

  const add = async (ml: number) => {
    try {
      await m.insert("water_logs", { logged_on: t, amount_ml: ml, logged_at: new Date().toISOString(), notes: a.isFightDay ? "dia de luta" : null });
      toast(`+${ml} ml`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  const saveTarget = async () => {
    const v = Number(targetInput);
    if (targetInput && (!Number.isFinite(v) || v < 500 || v > 10000)) return toast("Meta entre 500 e 10000 ml.", "error");
    try {
      await updateProfile.mutateAsync({ water_target_ml: targetInput ? Math.round(v) : null });
      toast("Meta atualizada");
      setEditingTarget(false);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  return (
    <div>
      <PageHeader title="Hidratação" subtitle={a.isFightDay ? "Hoje é dia de luta — atenção à reposição." : "Registro diário de água."} />

      <Card className="flex flex-col items-center gap-4 py-6">
        <ProgressRing value={target ? (a.today / target) * 100 : 0} size={150} stroke={10}>
          <div className="text-center">
            <Droplets className="mx-auto h-5 w-5 text-info" />
            <p className="tabular text-2xl font-semibold">{(a.today / 1000).toFixed(2)} L</p>
            <p className="text-xs text-muted">{target ? `de ${(target / 1000).toFixed(1)} L` : "sem meta"}</p>
          </div>
        </ProgressRing>
        <div className="grid w-full grid-cols-4 gap-2">
          {volumes.map((v) => (
            <Button key={v} variant="secondary" onClick={() => add(v)} className="flex-col gap-0 py-6">
              <span className="text-base">+{v}</span>
              <span className="text-[10px] text-muted">ml</span>
            </Button>
          ))}
        </div>
        <div className="flex w-full gap-2">
          <Input inputMode="numeric" placeholder="Outro volume (ml)" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))} />
          <Button
            variant="secondary"
            onClick={() => {
              const v = Number(custom);
              if (!v || v > 5000) return toast("Volume entre 1 e 5000 ml.", "error");
              add(v);
              setCustom("");
            }}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            title="Salvar como botão rápido"
            onClick={() => {
              const v = Number(custom);
              if (!v || v > 5000) return toast("Digite um volume para salvar como botão.", "info");
              saveVolumes([...volumes.slice(-3), v].slice(-4));
              toast("Botão salvo");
            }}
          >
            Fixar
          </Button>
        </div>
      </Card>

      <Card className="mt-3">
        <CardTitle action={!editingTarget && <Button size="sm" variant="ghost" onClick={() => { setTargetInput(target?.toString() ?? ""); setEditingTarget(true); }}>Editar</Button>}>Meta diária</CardTitle>
        {editingTarget ? (
          <div className="space-y-2">
            <Label>Meta (ml)</Label>
            <div className="flex gap-2">
              <Input inputMode="numeric" value={targetInput} onChange={(e) => setTargetInput(e.target.value.replace(/\D/g, ""))} placeholder="ex.: 3000" />
              <Button onClick={saveTarget} loading={updateProfile.isPending}>
                Salvar
              </Button>
              <Button variant="ghost" size="icon" onClick={() => setEditingTarget(false)} aria-label="Cancelar">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">{target ? `${target} ml por dia` : "Nenhuma meta definida."}</p>
        )}
        <p className="mt-2 text-[11px] leading-4 text-subtle">Não existe uma quantidade universal. Ajuste conforme rotina, clima e suor — em dias de luta a perda de líquidos é maior. A cor da urina e a sede são bons sinais complementares.</p>
      </Card>

      <div className="mt-3 grid grid-cols-3 gap-3">
        <Stat label="Dias de luta" value={a.avgFight !== null ? `${(a.avgFight / 1000).toFixed(1)}` : "—"} unit={a.avgFight !== null ? "L" : undefined} sub="média 30 dias" />
        <Stat label="Outros dias" value={a.avgRest !== null ? `${(a.avgRest / 1000).toFixed(1)}` : "—"} unit={a.avgRest !== null ? "L" : undefined} sub="média 30 dias" />
        <Stat label="Registros" value={a.daysLogged} sub="dias (30)" />
      </div>

      <Card className="mt-3">
        <CardTitle>Últimos 14 dias</CardTitle>
        <StackedBars
          data={a.chart}
          series={[
            { key: "normal", name: "Dia sem luta", color: SERIES.bjj },
            { key: "fight", name: "Dia de luta", color: SERIES.muay_thai },
          ]}
          unit="ml"
          target={target}
        />
      </Card>

      <SectionTitle>Hoje</SectionTitle>
      {entries.length === 0 ? (
        <p className="text-sm text-muted">Nenhum registro hoje.</p>
      ) : (
        <Card className="divide-y divide-line/60 p-0">
          {entries.map((w) => (
            <div key={w.id} className="flex items-center gap-3 px-4 py-2.5">
              <Droplets className="h-4 w-4 text-info" />
              <span className="flex-1 text-sm">{w.amount_ml} ml</span>
              <span className="text-xs text-subtle">{new Date(w.logged_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
              <button
                onClick={() => m.remove("water_logs", w.id).then(() => toast("Removido")).catch((e) => toast(e.message, "error"))}
                className="text-subtle hover:text-danger"
                aria-label="Remover registro"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </Card>
      )}
      <div className="mt-4">
        <InfoNote>Histórico completo de água disponível em Histórico. Registros de dias anteriores: {formatDate(addDays(t, -1))} e antes aparecem no gráfico.</InfoNote>
      </div>
    </div>
  );
}
