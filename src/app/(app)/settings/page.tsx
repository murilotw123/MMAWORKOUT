"use client";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, Download, KeyRound, ListChecks, Settings2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { FormFields, Input, Label, Select, Toggle, normalize, validate, type FieldDef, type FormValues } from "@/components/ui/form";
import { Sheet, useUi } from "@/components/ui/overlay";
import { Button, Card, CardTitle, ErrorState, InfoNote, LinkButton, PageLoading, Segmented, cn } from "@/components/ui/primitives";
import { TABLE_LABELS } from "@/lib/labels";
import { useDataset, useUpdateProfile } from "@/lib/data/hooks";
import { WEEKDAYS_SHORT } from "@/lib/dates";
import { EXPORT_TABLES, exportCsv, exportJson } from "@/lib/export";
import { getSupabase } from "@/lib/supabase/client";
import type { NotificationPrefs, Profile } from "@/lib/types";
import { kgTo, cmTo, round, toCm, toKg } from "@/lib/units";

export default function SettingsPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  if (isLoading) return <PageLoading />;
  if (error || !ds?.profile) return <ErrorState error={error ?? new Error("Perfil não encontrado.")} onRetry={refetch} />;
  return (
    <div className="space-y-4">
      <PageHeader title="Configurações" />
      <ProfileSection p={ds.profile} />
      <UnitsSection p={ds.profile} />
      <NotificationsSection p={ds.profile} />
      <Card>
        <CardTitle icon={<Settings2 className="h-4 w-4" />}>Rotina e exercícios</CardTitle>
        <div className="grid grid-cols-2 gap-2">
          <LinkButton href="/strength/routine" variant="outline">
            Rotina semanal
          </LinkButton>
          <LinkButton href="/strength/exercises" variant="outline">
            <ListChecks className="h-4 w-4" /> Exercícios
          </LinkButton>
        </div>
      </Card>
      <PasswordSection />
      <ExportSection />
      <DeleteSection />
    </div>
  );
}

function ProfileSection({ p }: { p: Profile }) {
  const update = useUpdateProfile();
  const { toast } = useUi();
  const wu = p.weight_unit;
  const lu = p.length_unit;
  const toForm = (): FormValues => ({
    display_name: p.display_name ?? "",
    birth_date: p.birth_date ?? "",
    sex: p.sex ?? "",
    height_cm: p.height_cm !== null ? round(cmTo(p.height_cm, lu), 1) : "",
    reference_weight_kg: p.reference_weight_kg !== null ? round(kgTo(p.reference_weight_kg, wu), 1) : "",
    reference_weight_is_estimate: p.reference_weight_is_estimate,
    estimated_body_fat_pct: p.estimated_body_fat_pct ?? "",
    target_body_fat_pct: p.target_body_fat_pct ?? "",
    target_weight_kg: p.target_weight_kg !== null ? round(kgTo(p.target_weight_kg, wu), 1) : "",
    fight_sessions_per_week: p.fight_sessions_per_week ?? "",
    plan_start_date: p.plan_start_date,
    plan_months: p.plan_months,
    nutrition_phase: p.nutrition_phase,
    protein_target_min_g: p.protein_target_min_g ?? "",
    protein_target_max_g: p.protein_target_max_g ?? "",
    calorie_target_kcal: p.calorie_target_kcal ?? "",
    maintenance_kcal_known: p.maintenance_kcal_known ?? "",
    water_target_ml: p.water_target_ml ?? "",
    sleep_target_hours: p.sleep_target_hours ?? "",
  });
  const [values, setValues] = useState<FormValues>(toForm);
  const [sports, setSports] = useState<string[]>(p.sports);
  const [days, setDays] = useState<number[]>(p.strength_days);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues(toForm());
    setSports(p.sports);
    setDays(p.strength_days);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);

  const fields: FieldDef[] = [
    { name: "display_name", label: "Nome", type: "text" },
    { name: "birth_date", label: "Nascimento", type: "date", half: true },
    { name: "sex", label: "Sexo", type: "select", half: true, options: [{ value: "male", label: "Masculino" }, { value: "female", label: "Feminino" }, { value: "other", label: "Outro" }] },
    { name: "height_cm", label: "Altura", type: "number", unit: lu, half: true, min: lu === "cm" ? 100 : 40, max: lu === "cm" ? 250 : 100 },
    { name: "reference_weight_kg", label: "Peso de referência", type: "number", unit: wu, half: true, min: 30, max: 550 },
    { name: "reference_weight_is_estimate", label: "Peso de referência é aproximado", type: "toggle" },
    { name: "estimated_body_fat_pct", label: "% gordura estimado (inicial)", type: "number", unit: "%", half: true, min: 3, max: 60 },
    { name: "target_body_fat_pct", label: "Objetivo de % gordura", type: "number", unit: "%", half: true, min: 3, max: 60 },
    { name: "target_weight_kg", label: "Meta de peso (opcional)", type: "number", unit: wu, half: true, min: 30, max: 550 },
    { name: "fight_sessions_per_week", label: "Lutas por semana", type: "number", half: true, min: 0, max: 21, step: 1 },
    { name: "plan_start_date", label: "Início do plano", type: "date", required: true, half: true },
    { name: "plan_months", label: "Duração (meses)", type: "number", required: true, half: true, min: 1, max: 60, step: 1 },
    {
      name: "nutrition_phase",
      label: "Fase nutricional",
      type: "select",
      required: true,
      options: [
        { value: "observation", label: "Observação (sem déficit)" },
        { value: "maintenance", label: "Manutenção" },
        { value: "recomp", label: "Recomposição" },
        { value: "deficit", label: "Déficit moderado" },
        { value: "surplus", label: "Superávit leve" },
      ],
    },
    { name: "protein_target_min_g", label: "Proteína mín.", type: "number", unit: "g", half: true, min: 0, max: 500, step: 1 },
    { name: "protein_target_max_g", label: "Proteína máx.", type: "number", unit: "g", half: true, min: 0, max: 500, step: 1 },
    { name: "maintenance_kcal_known", label: "Manutenção conhecida", type: "number", unit: "kcal", half: true, min: 800, max: 6000, step: 1, help: "Deixe vazio se desconhecida." },
    { name: "calorie_target_kcal", label: "Meta calórica", type: "number", unit: "kcal", half: true, min: 800, max: 6000, step: 1, help: "Defina só com dados suficientes." },
    { name: "water_target_ml", label: "Meta de água", type: "number", unit: "ml", half: true, min: 0, max: 10000, step: 50 },
    { name: "sleep_target_hours", label: "Meta de sono", type: "number", unit: "h", half: true, min: 3, max: 14, step: 0.5 },
  ];

  const save = async () => {
    const errs = validate(fields, values);
    if (values.protein_target_min_g && values.protein_target_max_g && Number(values.protein_target_min_g) > Number(values.protein_target_max_g)) errs.protein_target_max_g = "Máx. deve ser ≥ mín.";
    setErrors(errs);
    if (Object.keys(errs).length) return toast("Revise os campos.", "error");
    const v = normalize(fields, values);
    try {
      await update.mutateAsync({
        ...v,
        sex: v.sex || null,
        birth_date: v.birth_date || null,
        height_cm: v.height_cm !== null ? round(toCm(Number(v.height_cm), lu), 1) : null,
        reference_weight_kg: v.reference_weight_kg !== null ? round(toKg(Number(v.reference_weight_kg), wu), 2) : null,
        target_weight_kg: v.target_weight_kg !== null ? round(toKg(Number(v.target_weight_kg), wu), 2) : null,
        sports,
        strength_days: [...days].sort(),
        onboarding_reviewed: true,
      });
      toast("Perfil atualizado");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };

  return (
    <Card>
      <CardTitle>Perfil e objetivos</CardTitle>
      {!p.onboarding_reviewed && (
        <div className="mb-4">
          <InfoNote tone="yellow">Estes são os dados iniciais de referência do briefing. Ajuste o que for necessário e salve para confirmar.</InfoNote>
        </div>
      )}
      <FormFields fields={fields} values={values} setValues={setValues} errors={errors} />
      <div className="mt-4">
        <Label>Modalidades</Label>
        <div className="flex gap-2">
          {[
            ["bjj", "Jiu-jitsu"],
            ["muay_thai", "Muay Thai"],
          ].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setSports((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]))} className={cn("rounded-full px-3.5 py-1.5 text-xs font-medium", sports.includes(k) ? "bg-accent text-black" : "bg-surface-2 text-muted")}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4">
        <Label>Dias de musculação planejados</Label>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS_SHORT.map((d, i) => (
            <button key={d} type="button" onClick={() => setDays((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))} className={cn("rounded-lg py-2 text-xs font-medium", days.includes(i) ? "bg-accent text-black" : "bg-surface-2 text-muted")}>
              {d}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-subtle">Os treinos de cada dia são definidos em Rotina semanal.</p>
      </div>
      <Button className="mt-5 w-full" onClick={save} loading={update.isPending}>
        Salvar perfil
      </Button>
    </Card>
  );
}

function UnitsSection({ p }: { p: Profile }) {
  const update = useUpdateProfile();
  const { toast } = useUi();
  const set = async (patch: Partial<Profile>) => {
    try {
      await update.mutateAsync(patch);
      toast("Unidades atualizadas");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    }
  };
  return (
    <Card>
      <CardTitle>Unidades</CardTitle>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Peso</Label>
          <Segmented value={p.weight_unit} onChange={(v) => set({ weight_unit: v })} options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }]} />
        </div>
        <div>
          <Label>Medidas</Label>
          <Segmented value={p.length_unit} onChange={(v) => set({ length_unit: v })} options={[{ value: "cm", label: "cm" }, { value: "in", label: "in" }]} />
        </div>
      </div>
      <p className="mt-2 text-[11px] text-subtle">Os dados são guardados em unidades métricas; a troca altera apenas a exibição e a digitação.</p>
    </Card>
  );
}

function NotificationsSection({ p }: { p: Profile }) {
  const update = useUpdateProfile();
  const { toast } = useUi();
  const defaults: NotificationPrefs = { daily_checkin: true, daily_checkin_time: "21:00", weekly_checkin: true, water: false, supplements: false };
  const prefs: NotificationPrefs = { ...defaults, ...((p.notification_prefs ?? {}) as Partial<NotificationPrefs>) };
  const [perm, setPerm] = useState<string>("default");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);
  const set = (patch: Partial<NotificationPrefs>) =>
    update
      .mutateAsync({ notification_prefs: { ...prefs, ...patch } })
      .then(() => toast("Preferência salva"))
      .catch((e) => toast(e.message, "error"));

  return (
    <Card>
      <CardTitle icon={<Bell className="h-4 w-4" />}>Notificações e lembretes</CardTitle>
      <Toggle checked={prefs.daily_checkin} onChange={(v) => set({ daily_checkin: v })} label="Lembrete de check-in diário" />
      {prefs.daily_checkin && (
        <div className="mb-2 flex items-center gap-2 pl-1">
          <Label htmlFor="ck-time">Horário</Label>
          <Input id="ck-time" type="time" className="w-32" defaultValue={prefs.daily_checkin_time} onBlur={(e) => e.target.value && e.target.value !== prefs.daily_checkin_time && set({ daily_checkin_time: e.target.value })} />
        </div>
      )}
      <Toggle checked={prefs.weekly_checkin} onChange={(v) => set({ weekly_checkin: v })} label="Lembrete de check-in semanal (domingo)" />
      <Toggle checked={prefs.water} onChange={(v) => set({ water: v })} label="Lembrete de água (sem registro até 12h)" />
      <Toggle checked={prefs.supplements} onChange={(v) => set({ supplements: v })} label="Lembrete de suplementos não marcados" />
      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-2 p-3">
        <p className="text-xs text-muted">
          Notificações do sistema: <strong className="text-fg">{perm === "granted" ? "permitidas" : perm === "denied" ? "bloqueadas no navegador" : perm === "unsupported" ? "não suportadas" : "não solicitadas"}</strong>
        </p>
        {perm === "default" && (
          <Button size="sm" variant="secondary" onClick={async () => setPerm(await Notification.requestPermission())}>
            Permitir
          </Button>
        )}
      </div>
      <p className="mt-2 text-[11px] leading-4 text-subtle">Os lembretes aparecem dentro do app e, com permissão, como notificação ao abrir o app. Notificações em segundo plano (app fechado) exigem um serviço de push — veja o README.</p>
    </Card>
  );
}

function PasswordSection() {
  const { toast } = useUi();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Card>
      <CardTitle icon={<KeyRound className="h-4 w-4" />}>Alterar senha</CardTitle>
      <div className="flex gap-2">
        <Input type="password" autoComplete="new-password" placeholder="Nova senha (mín. 8)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <Button
          variant="secondary"
          loading={busy}
          onClick={async () => {
            if (pw.length < 8) return toast("Mínimo de 8 caracteres.", "error");
            setBusy(true);
            const { error } = await getSupabase().auth.updateUser({ password: pw });
            setBusy(false);
            if (error) return toast(error.message, "error");
            setPw("");
            toast("Senha alterada");
          }}
        >
          Salvar
        </Button>
      </div>
    </Card>
  );
}

function ExportSection() {
  const { toast } = useUi();
  const [table, setTable] = useState<string>("body_measurements");
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
      toast("Exportação concluída");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    } finally {
      setBusy(null);
    }
  };
  return (
    <Card>
      <CardTitle icon={<Download className="h-4 w-4" />}>Exportar dados</CardTitle>
      <Button variant="secondary" className="w-full" loading={busy === "json"} onClick={() => run("json", exportJson)}>
        Backup completo (JSON)
      </Button>
      <div className="mt-2 flex gap-2">
        <Select value={table} onChange={(e) => setTable(e.target.value)}>
          {EXPORT_TABLES.map((t) => (
            <option key={t} value={t}>
              {TABLE_LABELS[t] ?? (t === "ai_messages" ? "Conversas com IA" : t === "audit_log" ? "Auditoria" : t)}
            </option>
          ))}
        </Select>
        <Button variant="secondary" loading={busy === "csv"} onClick={() => run("csv", () => exportCsv(table))}>
          CSV
        </Button>
      </div>
      <p className="mt-2 text-[11px] text-subtle">As fotos ficam no armazenamento privado; o backup inclui os caminhos e metadados.</p>
    </Card>
  );
}

function DeleteSection() {
  const { toast } = useUi();
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const del = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/account/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: text }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error);
      qc.clear();
      await getSupabase().auth.signOut();
      alert(j.deleted === "account" ? "Conta e dados excluídos." : j.note);
      router.replace("/login");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="border-danger/30">
      <CardTitle icon={<Trash2 className="h-4 w-4" />}>Excluir conta e dados</CardTitle>
      <p className="text-xs leading-5 text-muted">Remove permanentemente todos os registros, fotos e relatórios. Faça um backup antes.</p>
      <Button variant="danger" className="mt-3 w-full" onClick={() => setOpen(true)}>
        Excluir tudo
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Excluir conta e todos os dados?">
        <p className="text-sm text-muted">Esta ação é irreversível. Digite <strong className="text-fg">EXCLUIR</strong> para confirmar.</p>
        <Input className="mt-3" value={text} onChange={(e) => setText(e.target.value)} placeholder="EXCLUIR" />
        <Button variant="danger" className="mt-3 w-full" disabled={text !== "EXCLUIR"} loading={busy} onClick={del}>
          Excluir definitivamente
        </Button>
      </Sheet>
    </Card>
  );
}
