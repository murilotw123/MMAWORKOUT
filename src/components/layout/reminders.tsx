"use client";
import { Bell, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useDataset } from "@/lib/data/hooks";
import { addDays, today } from "@/lib/dates";

type Reminder = { id: string; text: string; href: string };

function readDismissed(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem("p15-dismissed") ?? "{}");
  } catch {
    return {};
  }
}

/**
 * Lembretes configurados em Configurações → Notificações.
 * Exibidos dentro do app e, se o navegador permitir, como notificação do sistema
 * (uma vez por dia, quando o app é aberto). Notificações push em segundo plano
 * exigem um serviço de push externo — veja o README.
 */
export function Reminders() {
  const { data } = useDataset();
  const [dismissed, setDismissed] = useState<Record<string, string>>({});
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDismissed(readDismissed());
    setNow(new Date());
  }, []);

  const reminders = useMemo<Reminder[]>(() => {
    if (!data?.profile || !now) return [];
    const prefs = data.profile.notification_prefs ?? {};
    const t = today();
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const out: Reminder[] = [];
    if (prefs.daily_checkin && hhmm >= (prefs.daily_checkin_time || "21:00") && !data.checkins.some((c) => c.checkin_on === t)) {
      out.push({ id: "daily", text: "Hora do check-in diário: peso (opcional), sono, disposição e observações.", href: "/checkins" });
    }
    if (prefs.weekly_checkin && now.getDay() === 0 && !data.reports.some((r) => r.kind === "weekly" && r.period_end >= addDays(t, -6))) {
      out.push({ id: "weekly", text: "Domingo: gere seu check-in semanal.", href: "/checkins?tab=reports" });
    }
    if (prefs.water && now.getHours() >= 12 && !data.water.some((w) => w.logged_on === t)) {
      out.push({ id: "water", text: "Nenhum registro de água hoje.", href: "/water" });
    }
    if (prefs.supplements) {
      const pending = data.supplements.filter((s) => s.active && !data.supplementLogs.some((l) => l.supplement_id === s.id && l.taken_on === t));
      if (pending.length) out.push({ id: "supp", text: `Suplementos não marcados hoje: ${pending.map((p) => p.name).join(", ")}.`, href: "/supplements" });
    }
    return out.filter((r) => dismissed[r.id] !== t);
  }, [data, dismissed, now]);

  useEffect(() => {
    if (!reminders.length || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const t = today();
    let shown: Record<string, string> = {};
    try {
      shown = JSON.parse(localStorage.getItem("p15-notified") ?? "{}");
    } catch {}
    for (const r of reminders) {
      if (shown[r.id] === t) continue;
      try {
        new Notification("PROJECT 15", { body: r.text, icon: "/icons/icon-192.png", tag: r.id });
      } catch {}
      shown[r.id] = t;
    }
    try {
      localStorage.setItem("p15-notified", JSON.stringify(shown));
    } catch {}
  }, [reminders]);

  if (!reminders.length) return null;
  const dismiss = (id: string) => {
    const next = { ...dismissed, [id]: today() };
    setDismissed(next);
    try {
      localStorage.setItem("p15-dismissed", JSON.stringify(next));
    } catch {}
  };

  return (
    <div className="mb-3 space-y-2">
      {reminders.map((r) => (
        <div key={r.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2.5 text-sm">
          <Bell className="h-4 w-4 shrink-0 text-accent" />
          <Link href={r.href} className="flex-1 leading-5 text-fg">
            {r.text}
          </Link>
          <button onClick={() => dismiss(r.id)} aria-label="Dispensar lembrete" className="text-subtle hover:text-fg">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
