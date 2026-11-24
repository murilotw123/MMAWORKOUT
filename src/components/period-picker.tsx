"use client";
import type { Period, PeriodKey } from "@/lib/period";
import { Input } from "./ui/form";
import { Segmented } from "./ui/primitives";

export function PeriodPicker({ period, onChange }: { period: Period; onChange: (p: Partial<Period>) => void }) {
  return (
    <div className="space-y-2">
      <Segmented<PeriodKey>
        value={period.key}
        onChange={(key) => onChange({ key })}
        options={[
          { value: "7", label: "7 dias" },
          { value: "15", label: "15 dias" },
          { value: "30", label: "30 dias" },
          { value: "90", label: "90 dias" },
          { value: "custom", label: "Personalizado" },
        ]}
      />
      {period.key === "custom" && (
        <div className="grid grid-cols-2 gap-2">
          <Input type="date" aria-label="Data inicial" value={period.from} max={period.to} onChange={(e) => e.target.value && onChange({ from: e.target.value })} />
          <Input type="date" aria-label="Data final" value={period.to} min={period.from} onChange={(e) => e.target.value && onChange({ to: e.target.value })} />
        </div>
      )}
    </div>
  );
}
