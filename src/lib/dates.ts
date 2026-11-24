// Datas são tratadas como strings ISO locais (YYYY-MM-DD) para evitar problemas de fuso.

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function today(): string {
  return toISODate(new Date());
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parseISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function addMonths(s: string, n: number): string {
  const d = parseISODate(s);
  d.setMonth(d.getMonth() + n);
  return toISODate(d);
}

/** Diferença em dias (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);
}

/** Lista inclusiva de datas entre from e to. */
export function dateRange(from: string, to: string): string[] {
  const out: string[] = [];
  let cur = from;
  let guard = 0;
  while (cur <= to && guard < 3700) {
    out.push(cur);
    cur = addDays(cur, 1);
    guard++;
  }
  return out;
}

/** Início da semana (segunda-feira). */
export function startOfWeek(s: string): string {
  const d = parseISODate(s);
  const dow = (d.getDay() + 6) % 7; // 0 = segunda
  d.setDate(d.getDate() - dow);
  return toISODate(d);
}

export function startOfMonth(s: string): string {
  return s.slice(0, 8) + "01";
}

export function endOfMonth(s: string): string {
  const d = parseISODate(startOfMonth(s));
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return toISODate(d);
}

export function weekday(s: string): number {
  return parseISODate(s).getDay();
}

export const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const WEEKDAYS_LONG = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
export const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const MONTHS_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function formatDate(s: string | null | undefined, opts: { withYear?: boolean; withWeekday?: boolean } = {}): string {
  if (!s) return "—";
  const d = parseISODate(s);
  let out = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  if (opts.withYear) out += ` ${d.getFullYear()}`;
  if (opts.withWeekday) out = `${WEEKDAYS_SHORT[d.getDay()]}, ${out}`;
  return out;
}

export function formatShort(s: string): string {
  const d = parseISODate(s);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${toISODate(d).split("-").reverse().join("/")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function relativeDay(s: string): string {
  const n = diffDays(s, today());
  if (n === 0) return "Hoje";
  if (n === 1) return "Ontem";
  if (n === -1) return "Amanhã";
  if (n > 1 && n < 7) return `Há ${n} dias`;
  return formatDate(s, { withYear: parseISODate(s).getFullYear() !== new Date().getFullYear() });
}
