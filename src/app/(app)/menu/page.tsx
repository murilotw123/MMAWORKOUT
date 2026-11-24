"use client";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRight, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/primitives";
import { NAV } from "@/lib/nav";
import { getSupabase } from "@/lib/supabase/client";

export default function MenuPage() {
  const router = useRouter();
  const qc = useQueryClient();
  return (
    <div>
      <PageHeader title="Menu" subtitle="Todos os módulos do PROJECT 15." />
      <Card className="divide-y divide-line/60 p-0">
        {NAV.filter((n) => n.href !== "/").map((n) => (
          <Link key={n.href} href={n.href} className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-2/60">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-2">
              <n.icon className="h-4.5 w-4.5 text-accent" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium">{n.label}</p>
              <p className="text-xs text-muted">{n.description}</p>
            </div>
            <ChevronRight className="h-4 w-4 text-subtle" />
          </Link>
        ))}
      </Card>
      <button
        onClick={async () => {
          await getSupabase().auth.signOut();
          qc.clear();
          router.replace("/login");
          router.refresh();
        }}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-line py-3 text-sm text-muted hover:text-fg"
      >
        <LogOut className="h-4 w-4" /> Sair da conta
      </button>
    </div>
  );
}
