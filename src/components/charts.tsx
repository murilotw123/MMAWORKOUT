"use client";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, ComposedChart } from "recharts";
import { formatShort } from "@/lib/dates";
import { fmtNum } from "@/lib/units";
import type { ReactNode } from "react";

/** Paleta categórica validada (escuro, superfície #131316) — ordem fixa por entidade. */
export const SERIES = {
  strength: "#22a447",
  bjj: "#3b97d3",
  muay_thai: "#d9790a",
  cardio: "#a855f7",
} as const;
const ACCENT = "#30d158";
const GRID = "#26262b";

type TooltipProps = { active?: boolean; payload?: { name?: string; value?: number; color?: string; dataKey?: string; payload?: Record<string, unknown> }[]; label?: string };

function ChartTooltip({ active, payload, label, unit, digits = 1, labelFormatter }: TooltipProps & { unit?: string; digits?: number; labelFormatter?: (l: string) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-surface-2/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <div className="mb-1 text-subtle">{labelFormatter ? labelFormatter(String(label)) : formatShort(String(label))}</div>
      {payload
        .filter((p) => p.value !== null && p.value !== undefined)
        .map((p) => (
          <div key={p.dataKey ?? p.name} className="flex items-center gap-2 text-fg">
            <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
            <span className="text-muted">{p.name}</span>
            <span className="tabular ml-auto font-medium">
              {fmtNum(p.value as number, digits)}
              {unit ? ` ${unit}` : ""}
            </span>
          </div>
        ))}
    </div>
  );
}

export function ChartEmpty({ children }: { children: ReactNode }) {
  return <div className="flex h-44 items-center justify-center rounded-xl bg-surface-2/50 px-6 text-center text-xs leading-5 text-subtle">{children}</div>;
}

/**
 * Série temporal: pontos registrados (marcadores) + média móvel opcional (linha).
 * Estimativas aparecem em amarelo e tracejado quando fornecidas em `estimate`.
 */
export function TrendChart({
  data,
  unit,
  digits = 1,
  height = 190,
  target,
  targetLabel,
  pointsName = "Registro",
  avgName = "Média móvel 7d",
  empty,
  minPoints = 1,
}: {
  data: { date: string; value?: number | null; avg?: number | null; estimate?: number | null }[];
  unit?: string;
  digits?: number;
  height?: number;
  target?: number | null;
  targetLabel?: string;
  pointsName?: string;
  avgName?: string;
  empty?: ReactNode;
  minPoints?: number;
}) {
  const n = data.filter((d) => d.value !== null && d.value !== undefined).length;
  if (n < minPoints) return <ChartEmpty>{empty ?? "Sem registros no período."}</ChartEmpty>;
  const hasAvg = data.some((d) => d.avg !== null && d.avg !== undefined);
  const hasEst = data.some((d) => d.estimate !== null && d.estimate !== undefined);
  const vals = data.flatMap((d) => [d.value, d.avg, d.estimate]).filter((v): v is number => typeof v === "number");
  if (target !== null && target !== undefined) vals.push(target);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const pad = Math.max((max - min) * 0.15, 0.5);
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="date" tickFormatter={formatShort} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis domain={[Math.floor((min - pad) * 10) / 10, Math.ceil((max + pad) * 10) / 10]} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => fmtNum(v, digits)} />
            <Tooltip content={<ChartTooltip unit={unit} digits={digits} />} cursor={{ stroke: "#52525b", strokeWidth: 1 }} />
            {target !== null && target !== undefined && (
              <ReferenceLine y={target} stroke="#71717a" strokeDasharray="4 4" label={{ value: targetLabel ?? "Meta", fill: "#a1a1aa", fontSize: 10, position: "insideTopRight" }} />
            )}
            {hasAvg && <Area type="monotone" dataKey="avg" name={avgName} stroke={ACCENT} strokeWidth={2} fill={ACCENT} fillOpacity={0.08} connectNulls dot={false} isAnimationActive />}
            <Line
              type="monotone"
              dataKey="value"
              name={pointsName}
              stroke={hasAvg ? "transparent" : ACCENT}
              strokeWidth={2}
              connectNulls
              dot={{ r: 4, fill: hasAvg ? "#a1a1aa" : ACCENT, stroke: "#131316", strokeWidth: 2 }}
              activeDot={{ r: 6 }}
            />
            {hasEst && <Line type="monotone" dataKey="estimate" name="Estimativa" stroke="#ffd60a" strokeDasharray="4 4" strokeWidth={2} connectNulls dot={{ r: 4, fill: "#ffd60a", stroke: "#131316", strokeWidth: 2 }} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {(hasAvg || hasEst) && (
        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: hasAvg ? "#a1a1aa" : ACCENT }} />
            {pointsName}
          </span>
          {hasAvg && (
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-3 rounded" style={{ background: ACCENT }} />
              {avgName}
            </span>
          )}
          {hasEst && (
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-warn" />
              Estimativa
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** Linha simples para séries de força (1RM estimado / carga máxima). */
export function SimpleLine({ data, unit, digits = 1, height = 170, name = "Valor" }: { data: { date: string; value: number | null }[]; unit?: string; digits?: number; height?: number; name?: string }) {
  if (data.filter((d) => d.value !== null).length < 1) return <ChartEmpty>Sem registros.</ChartEmpty>;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="date" tickFormatter={formatShort} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis tickLine={false} axisLine={false} width={48} domain={["auto", "auto"]} tickFormatter={(v) => fmtNum(v, digits)} />
          <Tooltip content={<ChartTooltip unit={unit} digits={digits} />} cursor={{ stroke: "#52525b" }} />
          <Line type="monotone" dataKey="value" name={name} stroke={ACCENT} strokeWidth={2} dot={{ r: 4, fill: ACCENT, stroke: "#131316", strokeWidth: 2 }} activeDot={{ r: 6 }} connectNulls />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barras empilhadas com legenda (sempre presente para ≥ 2 séries). */
export function StackedBars({
  data,
  series,
  height = 190,
  xFormatter = formatShort,
  unit,
  digits = 0,
  target,
}: {
  data: Record<string, number | string | null>[];
  series: { key: string; name: string; color: string }[];
  height?: number;
  xFormatter?: (v: string) => string;
  unit?: string;
  digits?: number;
  target?: number | null;
}) {
  const total = data.reduce((a, d) => a + series.reduce((s, x) => s + Number(d[x.key] ?? 0), 0), 0);
  if (!total) return <ChartEmpty>Sem registros no período.</ChartEmpty>;
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -24 }} barCategoryGap="22%">
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="x" tickFormatter={xFormatter} tickLine={false} axisLine={false} minTickGap={8} />
            <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={40} />
            <Tooltip content={<ChartTooltip unit={unit} digits={digits} labelFormatter={xFormatter} />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
            {target !== null && target !== undefined && <ReferenceLine y={target} stroke="#71717a" strokeDasharray="4 4" />}
            {series.map((s, i) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.name}
                stackId="a"
                fill={s.color}
                stroke="#131316"
                strokeWidth={series.length > 1 ? 2 : 0}
                radius={i === series.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                maxBarSize={28}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      {series.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted">
          {series.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
