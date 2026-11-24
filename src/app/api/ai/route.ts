import Anthropic from "@anthropic-ai/sdk";
import { NextResponse, type NextRequest } from "next/server";
import { buildAiContext, AI_SYSTEM_PROMPT } from "@/lib/ai/context";
import { fetchDataset } from "@/lib/data/fetch";
import { addDays, today } from "@/lib/dates";
import { getServerSupabase } from "@/lib/supabase/server";
import type { Report } from "@/lib/types";

export const maxDuration = 300;

const MODEL = process.env.AI_MODEL || "claude-opus-5-5";

/** Status da integração (sem expor a chave). */
export async function GET() {
  return NextResponse.json({ configured: Boolean(process.env.ANTHROPIC_API_KEY), model: MODEL });
}

type Body = { mode: "chat" | "report"; message?: string; reportId?: string };

export async function POST(req: NextRequest) {
  const supabase = await getServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "Integração de IA não configurada.", setup: "Defina a variável de ambiente ANTHROPIC_API_KEY no servidor (ex.: Vercel → Settings → Environment Variables) e faça um novo deploy." },
      { status: 503 },
    );
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }
  const message = (body.message ?? "").trim().slice(0, 4000);
  if (body.mode === "chat" && !message) return NextResponse.json({ error: "Mensagem vazia." }, { status: 400 });

  // Dados lidos com a sessão do próprio usuário: o RLS garante acesso apenas aos dados dele.
  const ds = await fetchDataset(supabase);
  const context = buildAiContext(ds);

  let userPrompt: string;
  let reportBase: Report | undefined;
  if (body.mode === "report") {
    reportBase = body.reportId ? ds.reports.find((r) => r.id === body.reportId) : undefined;
    userPrompt = reportBase
      ? `Analise o relatório "${reportBase.title}" (métricas abaixo) em conjunto com o histórico completo. Gere um relatório de evolução com: Resumo, O que melhorou, Pontos de atenção, Dados ausentes, Prioridades para os próximos 15 dias.\n\nMÉTRICAS DO RELATÓRIO:\n${JSON.stringify(reportBase.metrics)}`
      : `Gere um relatório de evolução dos últimos 30 dias com: Resumo, Composição corporal, Força, Lutas e carga total, Nutrição, Recuperação, Dados ausentes, Prioridades para os próximos 15 dias. ${message ? `Foco pedido pelo usuário: ${message}` : ""}`;
  } else {
    userPrompt = message;
  }

  const { data: history } = await supabase.from("ai_messages").select("role,content").order("created_at", { ascending: false }).limit(12);
  const past: Anthropic.Beta.Messages.BetaMessageParam[] = body.mode === "chat" ? (history ?? []).reverse().map((h) => ({ role: h.role as "user" | "assistant", content: h.content as string })) : [];
  // garante alternância começando por "user"
  while (past.length && past[0].role !== "user") past.shift();

  const client = new Anthropic();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      try {
        const s = client.beta.messages.stream({
          model: MODEL,
          max_tokens: 16000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "medium" },
          system: [
            { type: "text", text: AI_SYSTEM_PROMPT },
            { type: "text", text: `DADOS DO USUÁRIO (JSON, unidades métricas):\n${JSON.stringify(context)}`, cache_control: { type: "ephemeral" } },
          ],
          messages: [...past, { role: "user", content: userPrompt }],
        });
        s.on("text", (delta) => {
          full += delta;
          controller.enqueue(encoder.encode(delta));
        });
        const final = await s.finalMessage();
        if (final.stop_reason === "refusal") {
          const note = "\n\n_Não foi possível responder a esta solicitação._";
          full += note;
          controller.enqueue(encoder.encode(note));
        }
        // Persistência: conversa e relatórios ficam no histórico
        if (body.mode === "chat") {
          await supabase.from("ai_messages").insert([
            { role: "user", content: message },
            { role: "assistant", content: full },
          ]);
        } else {
          const to = today();
          const from = reportBase?.period_start ?? addDays(to, -29);
          await supabase.from("reports").insert({
            kind: "ai",
            period_start: from,
            period_end: reportBase?.period_end ?? to,
            title: `Análise da IA · ${reportBase ? reportBase.title.split(" · ")[0] : "Últimos 30 dias"} · ${to.split("-").reverse().join("/")}`,
            metrics: { model: MODEL, base_report_id: reportBase?.id ?? null },
            summary: full,
            source: "ai",
          });
        }
        controller.close();
      } catch (e) {
        let msg = "Erro ao consultar a IA.";
        if (e instanceof Anthropic.AuthenticationError) msg = "Chave da API inválida (ANTHROPIC_API_KEY).";
        else if (e instanceof Anthropic.RateLimitError) msg = "Limite de uso da API atingido. Tente novamente em instantes.";
        else if (e instanceof Anthropic.APIError) msg = `Erro da API de IA (${e.status ?? "?"}).`;
        controller.enqueue(encoder.encode(`\n\n⚠️ ${msg}`));
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
