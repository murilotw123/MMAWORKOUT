"use client";
import { FormSheet, type FieldDef } from "@/components/ui/form";
import { useMutate, useUnits } from "@/lib/data/hooks";
import { today } from "@/lib/dates";
import { MEASUREMENT_METHODS, METRIC_LABELS } from "@/lib/labels";
import type { BodyMeasurement, MetricKey } from "@/lib/types";
import { canonicalUnit, displayUnit, displayValue, inputToCanonical, metricKind, round } from "@/lib/units";

export function MeasurementSheet({
  open,
  onClose,
  metric: fixedMetric,
  record,
}: {
  open: boolean;
  onClose: () => void;
  metric?: MetricKey;
  record?: BodyMeasurement | null;
}) {
  const u = useUnits();
  const m = useMutate();
  const metric = record?.metric ?? fixedMetric;

  const fields: FieldDef[] = [
    ...(!metric
      ? [
          {
            name: "metric",
            label: "Medida",
            type: "select" as const,
            required: true,
            options: (Object.keys(METRIC_LABELS) as MetricKey[]).map((k) => ({ value: k, label: METRIC_LABELS[k] })),
          },
        ]
      : []),
    { name: "custom_name", label: "Nome da medida", type: "text", required: true, placeholder: "ex.: antebraço", hidden: (v) => (metric ?? v.metric) !== "custom" },
    { name: "measured_on", label: "Data", type: "date", required: true, half: true },
    {
      name: "value",
      label: "Valor",
      type: "number",
      required: true,
      min: 0.1,
      max: 1000,
      half: true,
      unit: metric ? displayUnit(metric, canonicalUnit(metric), u) : undefined,
    },
    { name: "method", label: "Método de medição", type: "text", list: MEASUREMENT_METHODS[metric ?? ""] ?? MEASUREMENT_METHODS.default, placeholder: "Selecione ou digite" },
    {
      name: "is_estimate",
      label: "É uma estimativa",
      type: "toggle",
      help: "Marque se o valor não foi medido (ex.: estimativa visual ou aproximação). Estimativas não entram em tendências.",
    },
    { name: "notes", label: "Observação", type: "textarea", placeholder: "Condições: horário, jejum, roupa, local..." },
  ];

  const initial = record
    ? {
        metric: record.metric,
        custom_name: record.custom_name,
        measured_on: record.measured_on,
        value: round(displayValue(record.metric, Number(record.value), record.unit, u), 2),
        method: record.method,
        is_estimate: record.is_estimate,
        notes: record.notes,
      }
    : { metric: metric ?? "weight", custom_name: "", measured_on: today(), value: "", method: "", is_estimate: false, notes: "" };

  const title = record ? `Editar ${METRIC_LABELS[record.metric].toLowerCase()}` : metric ? `Registrar ${METRIC_LABELS[metric].toLowerCase()}` : "Nova medida";

  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={title}
      fields={fields}
      initial={initial}
      intro={
        metricKind(metric ?? "") === "percent" ? (
          <p className="text-xs text-muted">Diferentes métodos (bioimpedância, dobras, DEXA) podem divergir vários pontos. Prefira sempre o mesmo método.</p>
        ) : undefined
      }
      onSubmit={async (v) => {
        const mk = (metric ?? v.metric) as MetricKey;
        const unit = canonicalUnit(mk);
        const payload = {
          metric: mk,
          custom_name: mk === "custom" ? (v.custom_name as string) : null,
          measured_on: v.measured_on as string,
          value: round(inputToCanonical(mk, Number(v.value), unit, u), 2),
          unit,
          method: (v.method as string) || null,
          is_estimate: Boolean(v.is_estimate),
          notes: (v.notes as string) || null,
        };
        if (record) await m.update("body_measurements", record.id, payload);
        else await m.insert("body_measurements", payload);
      }}
      onDelete={record ? () => m.remove("body_measurements", record.id) : undefined}
    />
  );
}
