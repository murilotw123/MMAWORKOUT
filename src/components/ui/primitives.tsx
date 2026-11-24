"use client";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";

export { clsx as cn };

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-black hover:bg-accent-strong font-semibold",
  secondary: "bg-surface-3 text-fg hover:bg-[#2e2e34]",
  ghost: "bg-transparent text-muted hover:text-fg hover:bg-surface-2",
  danger: "bg-danger-soft text-danger hover:bg-danger/25",
  outline: "border border-line text-fg hover:bg-surface-2",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
  md: "h-11 px-4 text-sm rounded-xl gap-2",
  lg: "h-12 px-5 text-base rounded-2xl gap-2",
  icon: "h-10 w-10 rounded-xl",
};

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center whitespace-nowrap transition-colors active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none select-none",
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function LinkButton({ variant = "secondary", size = "md", className, ...rest }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={clsx("inline-flex items-center justify-center whitespace-nowrap transition-colors", variants[variant], sizes[size], className)} {...rest} />;
}

export function Card({ className, children, ...rest }: ComponentProps<"div">) {
  return (
    <div className={clsx("rounded-[var(--radius-card)] bg-surface border border-line/60 p-4", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardTitle({ children, action, icon, className }: { children: ReactNode; action?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={clsx("mb-3 flex items-center justify-between gap-2", className)}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
        {icon && <span className="text-muted">{icon}</span>}
        {children}
      </h3>
      {action}
    </div>
  );
}

type Tone = "neutral" | "green" | "yellow" | "red" | "blue";
const tones: Record<Tone, string> = {
  neutral: "bg-surface-3 text-muted",
  green: "bg-accent-soft text-accent",
  yellow: "bg-warn-soft text-warn",
  red: "bg-danger-soft text-danger",
  blue: "bg-info/15 text-info",
};

export function Badge({ tone = "neutral", children, className, title }: { tone?: Tone; children: ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={clsx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-4", tones[tone], className)}>
      {children}
    </span>
  );
}

/** Selo padronizado para diferenciar estimativas de medições. */
export function SourceBadge({ estimate, className }: { estimate: boolean; className?: string }) {
  return estimate ? (
    <Badge tone="yellow" className={className} title="Valor estimado — não é uma medição">
      Estimativa
    </Badge>
  ) : (
    <Badge tone="green" className={className} title="Valor medido/registrado">
      Medido
    </Badge>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={clsx("h-5 w-5 animate-spin text-muted", className)} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-xl bg-surface-2", className)} />;
}

export function PageLoading() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-28" />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-48" />
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-line px-6 py-10 text-center">
      {icon && <div className="mb-3 text-subtle">{icon}</div>}
      <p className="text-sm font-medium text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs leading-5 text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <Card className="border-danger/30">
      <p className="text-sm font-medium text-danger">Não foi possível carregar os dados.</p>
      <p className="mt-1 text-xs text-muted">{error instanceof Error ? error.message : String(error)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </Card>
  );
}

export function ProgressBar({ value, tone = "green", className }: { value: number | null; tone?: "green" | "yellow" | "red" | "neutral"; className?: string }) {
  const color = { green: "bg-accent", yellow: "bg-warn", red: "bg-danger", neutral: "bg-muted" }[tone];
  return (
    <div className={clsx("h-1.5 w-full overflow-hidden rounded-full bg-surface-3", className)}>
      <div className={clsx("h-full rounded-full transition-[width] duration-700", color)} style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 64, stroke = 6, children, tone = "green" }: { value: number | null; size?: number; stroke?: number; children?: ReactNode; tone?: "green" | "yellow" | "red" }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value ?? 0));
  const color = { green: "var(--color-accent)", yellow: "var(--color-warn)", red: "var(--color-danger)" }[tone];
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--color-surface-3)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (v / 100) * c}
          style={{ transition: "stroke-dashoffset 0.8s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

export function Stat({
  label,
  value,
  unit,
  sub,
  badge,
  tone,
  className,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  sub?: ReactNode;
  badge?: ReactNode;
  tone?: "green" | "yellow" | "red";
  className?: string;
}) {
  const toneCls = tone === "green" ? "text-accent" : tone === "yellow" ? "text-warn" : tone === "red" ? "text-danger" : "text-fg";
  return (
    <Card className={clsx("flex flex-col gap-1 p-3.5", className)}>
      <div className="flex items-start justify-between gap-1">
        <span className="text-[11px] font-medium uppercase tracking-wide text-subtle">{label}</span>
        {badge}
      </div>
      <div className={clsx("tabular font-[family-name:var(--font-display)] text-2xl font-semibold leading-tight", toneCls)}>
        {value}
        {unit && <span className="ml-1 text-sm font-normal text-muted">{unit}</span>}
      </div>
      {sub && <div className="text-[11px] leading-4 text-muted">{sub}</div>}
    </Card>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string }) {
  return (
    <div className={clsx("no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-surface-2 p-1", className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            "flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
            value === o.value ? "bg-surface-3 text-fg shadow" : "text-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-subtle">{children}</h2>
      {action}
    </div>
  );
}

export function InfoNote({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "yellow" | "red" | "green" }) {
  const cls = {
    neutral: "border-line bg-surface-2 text-muted",
    yellow: "border-warn/30 bg-warn-soft text-warn",
    red: "border-danger/30 bg-danger-soft text-danger",
    green: "border-accent/30 bg-accent-soft text-accent",
  }[tone];
  return <div className={clsx("rounded-xl border px-3 py-2 text-xs leading-5", cls)}>{children}</div>;
}
