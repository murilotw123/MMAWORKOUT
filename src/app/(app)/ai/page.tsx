"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, FileText, Send, Trash2, User } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Markdown } from "@/components/markdown";
import { PageHeader } from "@/components/layout/page-header";
import { Textarea } from "@/components/ui/form";
import { useUi } from "@/components/ui/overlay";
import { Button, Card, InfoNote, PageLoading, Spinner } from "@/components/ui/primitives";
import { DATASET_KEY, useDataset, useTable } from "@/lib/data/hooks";
import { getSupabase } from "@/lib/supabase/client";

const SUGGESTIONS = [
  "Estou evoluindo?",
  "Estou ganhando massa muscular?",
  "Minha cintura está diminuindo?",
  "Minha alimentação está adequada?",
  "Estou treinando demais?",
  "Minha força está aumentando?",
  "Como foi meu último mês?",
  "Estou recuperando bem?",
  "O que devo priorizar nos próximos 15 dias?",
];

export default function AiPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Ai />
    </Suspense>
  );
}

function Ai() {
  const params = useSearchParams();
  const reportId = params.get("report");
  const qc = useQueryClient();
  const { toast, confirm } = useUi();
  const { data: ds } = useDataset();
  const status = useQuery({ queryKey: ["ai-status"], queryFn: async () => (await fetch("/api/ai")).json() as Promise<{ configured: boolean; model: string }> });
  const history = useTable("ai_messages", "created_at", true);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState<{ question: string; answer: string } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history.data?.length, streaming?.answer]);

  const run = async (mode: "chat" | "report", message: string, rid?: string) => {
    if (streaming) return;
    setStreaming({ question: mode === "report" ? (rid ? "Análise do relatório selecionado" : "Gerar relatório de evolução (30 dias)") : message, answer: "" });
    setInput("");
    try {
      const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode, message, reportId: rid }) });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `Erro ${res.status}`);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setStreaming((s) => (s ? { ...s, answer: acc } : s));
      }
      await qc.invalidateQueries({ queryKey: ["table", "ai_messages"] });
      if (mode === "report") {
        await qc.invalidateQueries({ queryKey: DATASET_KEY });
        toast("Relatório da IA salvo em Check-ins → Relatórios");
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    } finally {
      setStreaming(null);
    }
  };

  const clear = async () => {
    if (!(await confirm({ title: "Apagar conversa?", message: "Remove as mensagens do chat. Relatórios salvos são mantidos.", confirmLabel: "Apagar", danger: true }))) return;
    const { error } = await getSupabase().from("ai_messages").delete().gte("created_at", "1970-01-01");
    if (error) return toast(error.message, "error");
    qc.invalidateQueries({ queryKey: ["table", "ai_messages"] });
    toast("Conversa apagada");
  };

  if (status.isLoading) return <PageLoading />;
  const configured = status.data?.configured;
  const report = reportId ? ds?.reports.find((r) => r.id === reportId) : null;
  const msgs = history.data ?? [];

  return (
    <div className="flex min-h-[calc(100dvh-9rem)] flex-col">
      <PageHeader
        title="Personal IA"
        subtitle="Análises baseadas somente nos seus registros."
        action={
          msgs.length > 0 && (
            <Button size="sm" variant="ghost" onClick={clear} aria-label="Apagar conversa">
              <Trash2 className="h-4 w-4" />
            </Button>
          )
        }
      />

      {!configured ? (
        <Card className="space-y-3">
          <p className="font-semibold">Integração de IA não configurada</p>
          <p className="text-sm leading-6 text-muted">O restante do aplicativo funciona normalmente. Para ativar o assistente:</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Crie uma chave em console.anthropic.com (API Keys).</li>
            <li>
              Adicione a variável <code className="text-fg">ANTHROPIC_API_KEY</code> no servidor (arquivo <code className="text-fg">.env.local</code> ou Vercel → Settings → Environment Variables).
            </li>
            <li>Opcional: <code className="text-fg">AI_MODEL</code> para escolher outro modelo (padrão: claude-opus-5-5).</li>
            <li>Reinicie o servidor / faça novo deploy.</li>
          </ol>
          <InfoNote>A chave fica apenas no servidor e nunca é enviada ao navegador. Enquanto isso, use os relatórios automáticos em <Link className="text-accent" href="/checkins?tab=reports">Check-ins</Link>, que não dependem de IA.</InfoNote>
        </Card>
      ) : (
        <>
          <InfoNote>
            A IA recebe um resumo dos seus dados (sem nome, e-mail ou fotos) e é instruída a nunca inventar números, sinalizar dados ausentes e não fazer diagnósticos. Modelo: {status.data?.model}.
          </InfoNote>

          {report && (
            <Card className="mt-3 flex items-center gap-3">
              <FileText className="h-5 w-5 text-muted" />
              <p className="flex-1 text-sm">{report.title}</p>
              <Button size="sm" onClick={() => run("report", "", report.id)} disabled={!!streaming}>
                Analisar
              </Button>
            </Card>
          )}

          <div className="mt-4 flex-1 space-y-4">
            {history.isLoading && <Spinner />}
            {msgs.map((m) => (
              <Message key={m.id} role={m.role} content={m.content} />
            ))}
            {streaming && (
              <>
                <Message role="user" content={streaming.question} />
                <Message role="assistant" content={streaming.answer} pending />
              </>
            )}
            {!msgs.length && !streaming && (
              <div className="space-y-3">
                <p className="text-sm text-muted">Sugestões:</p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => run("chat", s)} className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs hover:border-accent/50">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="pb-safe sticky bottom-20 mt-4 space-y-2 bg-bg/90 pt-2 backdrop-blur lg:bottom-0">
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              <button onClick={() => run("report", "")} disabled={!!streaming} className="flex shrink-0 items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-xs disabled:opacity-50">
                <FileText className="h-3.5 w-3.5" /> Gerar relatório de evolução
              </button>
              {msgs.length > 0 &&
                SUGGESTIONS.slice(0, 5).map((s) => (
                  <button key={s} onClick={() => run("chat", s)} disabled={!!streaming} className="shrink-0 rounded-full bg-surface-2 px-3 py-1.5 text-xs disabled:opacity-50">
                    {s}
                  </button>
                ))}
            </div>
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (input.trim()) run("chat", input.trim());
              }}
            >
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (input.trim()) run("chat", input.trim());
                  }
                }}
                placeholder="Pergunte sobre sua evolução..."
                className="min-h-11 resize-none"
                rows={1}
                maxLength={4000}
              />
              <Button type="submit" size="icon" className="h-11 w-11 shrink-0" disabled={!input.trim() || !!streaming} aria-label="Enviar">
                {streaming ? <Spinner className="text-black" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}

function Message({ role, content, pending }: { role: "user" | "assistant"; content: string; pending?: boolean }) {
  return (
    <div className={`flex gap-2.5 ${role === "user" ? "flex-row-reverse" : ""}`}>
      <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${role === "user" ? "bg-surface-3" : "bg-accent-soft"}`}>
        {role === "user" ? <User className="h-4 w-4 text-muted" /> : <Bot className="h-4 w-4 text-accent" />}
      </div>
      <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${role === "user" ? "bg-surface-3 text-sm" : "border border-line/60 bg-surface"}`}>
        {role === "user" ? content : content ? <Markdown text={content} /> : pending ? <Spinner /> : null}
      </div>
    </div>
  );
}
