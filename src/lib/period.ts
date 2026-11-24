"use client";
import { useEffect, useState } from "react";
import { addDays, today } from "./dates";

export type PeriodKey = "7" | "15" | "30" | "90" | "custom";
export type Period = { key: PeriodKey; from: string; to: string };

/** Período selecionado (preferência guardada localmente — não é dado crítico). */
export function usePeriod(storageKey = "p15-period"): [Period, (p: Partial<Period>) => void] {
  const [p, setP] = useState<Period>(() => ({ key: "30", from: addDays(today(), -29), to: today() }));
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as Period;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (saved.key === "custom") setP(saved);
        else setP({ key: saved.key, from: addDays(today(), -(Number(saved.key) - 1)), to: today() });
      }
    } catch {}
  }, [storageKey]);
  const update = (next: Partial<Period>) => {
    setP((cur) => {
      let v: Period = { ...cur, ...next };
      if (next.key && next.key !== "custom") v = { key: next.key, from: addDays(today(), -(Number(next.key) - 1)), to: today() };
      if (v.from > v.to) v = { ...v, from: v.to };
      try {
        localStorage.setItem(storageKey, JSON.stringify(v));
      } catch {}
      return v;
    });
  };
  return [p, update];
}
