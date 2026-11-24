"use client";
import { FormSheet, type FieldDef } from "@/components/ui/form";
import { useMutate } from "@/lib/data/hooks";
import { formatDate, today } from "@/lib/dates";
import type { RecoveryLog } from "@/lib/types";

export function RecoveryForm({ open, rec, onClose, date }: { open: boolean; rec?: RecoveryLog | null; onClose: () => void; date?: string }) {
  const m = useMutate();
  const fields: FieldDef[] = [
    { name: "logged_on", label: "Data", type: "date", required: true, half: true },
    { name: "sleep_hours", label: "Horas de sono", type: "number", min: 0, max: 24, step: 0.25, unit: "h", half: true },
    { name: "sleep_quality", label: "Qualidade do sono", type: "scale", lowLabel: "péssima", highLabel: "excelente" },
    { name: "wake_energy", label: "Disposição ao acordar", type: "scale", lowLabel: "exausto", highLabel: "ótima" },
    { name: "muscle_fatigue", label: "Fadiga muscular", type: "scale", lowLabel: "nenhuma", highLabel: "extrema" },
    { name: "soreness", label: "Dor muscular", type: "scale", lowLabel: "nenhuma", highLabel: "intensa" },
    { name: "stress", label: "Estresse", type: "scale", lowLabel: "baixo", highLabel: "muito alto" },
    { name: "motivation", label: "Motivação para treinar", type: "scale", lowLabel: "nenhuma", highLabel: "muita" },
    { name: "resting_hr", label: "FC de repouso (se disponível)", type: "number", min: 25, max: 150, step: 1, unit: "bpm" },
    { name: "notes", label: "Observações", type: "textarea", placeholder: "Dores específicas, lesões, cochilos..." },
  ];
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={rec ? `Recuperação · ${formatDate(rec.logged_on)}` : "Registro de recuperação"}
      fields={fields}
      initial={rec ? { ...rec } : { logged_on: date ?? today(), sleep_hours: "", sleep_quality: null, wake_energy: null, muscle_fatigue: null, soreness: null, stress: null, motivation: null, resting_hr: "", notes: "" }}
      onSubmit={async (v) => {
        const payload = {
          logged_on: v.logged_on as string,
          sleep_hours: v.sleep_hours as number | null,
          sleep_quality: v.sleep_quality as number | null,
          wake_energy: v.wake_energy as number | null,
          muscle_fatigue: v.muscle_fatigue as number | null,
          soreness: v.soreness as number | null,
          stress: v.stress as number | null,
          motivation: v.motivation as number | null,
          resting_hr: v.resting_hr as number | null,
          notes: (v.notes as string) || null,
        };
        if (rec) await m.update("recovery_logs", rec.id, payload);
        else await m.upsert("recovery_logs", payload, "user_id,logged_on");
      }}
      onDelete={rec ? () => m.remove("recovery_logs", rec.id) : undefined}
    />
  );
}
