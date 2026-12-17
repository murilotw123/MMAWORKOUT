// Testes E2E dos fluxos principais (Playwright, viewport de celular).
// Pré-requisitos: tests/e2e/start-db.sh, mock-supabase.mjs e `next start` apontando para o mock.
// Uso: node tests/e2e/flows.mjs [diretório-de-screenshots]
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

// Playwright pode estar instalado globalmente (NODE_PATH) ou no projeto.
const { chromium } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.argv[2] ?? "/tmp/p15-shots";
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const errors = [];
let page;

async function step(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t0 });
    console.log(`✔ ${name}`);
  } catch (e) {
    results.push({ name, ok: false, error: e.message.split("\n")[0] });
    console.log(`✘ ${name}: ${e.message.split("\n")[0]}`);
    await page.screenshot({ path: path.join(SHOTS, `FAIL-${name.replace(/\W+/g, "_")}.png`), fullPage: true }).catch(() => {});
  }
}
const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
const toast = (text) => page.getByRole("status").filter({ hasText: text }).first().waitFor({ timeout: 8000 });
const go = async (p) => {
  await page.goto(BASE + p);
  await page.waitForLoadState("networkidle");
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: "pt-BR", acceptDownloads: true });
page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
page.on("console", (m) => m.type() === "error" && !m.text().includes("favicon") && errors.push(`console: ${m.text()}`));

const email = `atleta${Date.now()}@teste.dev`;

await step("rota privada redireciona para login", async () => {
  await page.goto(BASE + "/strength");
  await page.waitForURL(/\/login/);
  await page.getByRole("heading", { name: "Entrar" }).waitFor();
});

await step("validação de cadastro", async () => {
  await go("/signup");
  await page.getByLabel("E-mail").fill("invalido");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByText("Informe um e-mail válido.").waitFor();
  await page.getByLabel("E-mail").fill(email);
  await page.locator("#password").fill("123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByText("pelo menos 8 caracteres").waitFor();
});

await step("cadastro cria perfil inicial e abre dashboard", async () => {
  await page.getByLabel("Nome (opcional)").fill("Atleta Teste");
  await page.locator("#password").fill("senhaforte123");
  await page.locator("#confirm").fill("senhaforte123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL(BASE + "/");
  await page.getByRole("heading", { name: /Olá, Atleta/ }).waitFor({ timeout: 15000 });
  await page.getByText("Revise e confirme").waitFor();
  await page.getByRole("button", { name: "Registrar e ativar" }).waitFor();
  await page.getByText("Estimativa").first().waitFor();
  await shot("01-dashboard-inicial");
});

await step("registrar peso pelo dashboard", async () => {
  await page.getByRole("button", { name: "Peso" }).first().click();
  await page.getByLabel("Valor").fill("66.4");
  await page.getByRole("button", { name: "Salvar" }).click();
  await toast("Salvo com sucesso");
  await page.getByText("66,4").first().waitFor();
});

await step("evolução corporal: avaliação completa com cintura", async () => {
  await go("/body");
  await page.getByRole("button", { name: "Registrar" }).first().click();
  await page.getByLabel("Cintura (abdominal)").fill("82.5");
  await page.getByLabel("Braço").fill("33");
  await page.getByRole("button", { name: "Salvar" }).click();
  await toast("Avaliação registrada");
  await page.getByRole("button", { name: "Cintura (abdominal)" }).click();
  await page.getByText("82,5 cm").first().waitFor();
  await shot("02-corpo");
});

await step("musculação mostra rotina inicial Força Básica (A–C, Sex/Sáb/Dom)", async () => {
  await go("/strength");
  for (const n of ["A · Terra e puxada", "B · Agachamento e empurrar", "C · Costas, ombros e braços"]) await page.getByText(n, { exact: true }).first().waitFor();
  await shot("03-treinos");
});

await step("registrar treino da rotina com séries", async () => {
  await go("/strength/routine");
  await page.getByText("Agachamento livre").first().waitFor();
  await go("/strength");
  await page.locator('a[href*="/strength/workout?template="]').filter({ hasText: "B · Agachamento e empurrar" }).first().click();
  await page.waitForURL(/workout\?template=/);
  await page.getByText("Agachamento livre").first().waitFor();
  await page.getByText("Exercício principal · Cadência 3010 · PSE 8").first().waitFor();
  const href = await page.getByRole("link", { name: "Vídeo de execução" }).first().getAttribute("href");
  if (!href?.includes("youtube.com/results?search_query=Agachamento")) throw new Error(`link de vídeo inesperado: ${href}`);
  const weights = page.getByLabel("Carga");
  const reps = page.getByLabel("Repetições");
  await weights.nth(0).fill("40");
  await reps.nth(0).fill("12");
  await weights.nth(1).fill("40");
  await reps.nth(1).fill("11");
  await weights.nth(2).fill("40");
  await reps.nth(2).fill("10");
  await page.getByLabel("Duração (min)").fill("55");
  await page.getByLabel("Esforço da sessão (RPE 1–10)").fill("7");
  await shot("04-registro-treino");
  await page.getByRole("button", { name: "Finalizar treino" }).click();
  await toast("Treino salvo");
  await page.waitForURL(BASE + "/strength");
  await page.getByText("3 séries · 55 min · RPE 7").waitFor();
});

await step("editar treino salvo (diff de séries)", async () => {
  await page.getByText("3 séries · 55 min · RPE 7").click();
  await page.waitForURL(/workout\?id=/);
  await page.getByLabel("Repetições").nth(2).fill("12");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await toast("Treino atualizado");
});

await step("sessão de jiu-jitsu", async () => {
  await go("/fights?new=1");
  await page.getByText("Nova sessão de luta").waitFor();
  await page.getByLabel("Técnica trabalhada").fill("Passagem de guarda");
  await page.getByLabel("Quantidade de rolas").fill("5");
  await page.getByRole("button", { name: "Salvar" }).click();
  await toast("Salvo com sucesso");
  await page.getByText("Jiu-jitsu · 60 min").first().waitFor();
  await shot("05-lutas");
});

await step("alimentação mostra somente o cardápio", async () => {
  await go("/nutrition");
  await page.getByText(/Peso de rotina 63–64 kg/).first().waitFor();
  await page.getByText("Semana da competição").waitFor();
  // usuário de teste pesa 66,4 kg → acima da faixa → secagem recomendada
  await page.getByText("Secagem (recomendado)").waitFor();
  await page.getByRole("button", { name: /Começar secagem/ }).click();
  await page.getByRole("button", { name: "Começar", exact: true }).click();
  // 66,4 → 63,5 kg a 0,5 kg/semana → 6 semanas
  await toast("Plano de 6 semanas iniciado");
  await page.getByText("Sem 6").waitFor();
  await page.getByText("no plano").first().waitFor();
  await page.getByRole("tab", { name: /Manutenção/ }).click();
  await page.getByText("Jantar", { exact: true }).first().waitFor();
  await page.getByRole("tab", { name: /Secagem/ }).click();
  await page.getByText("Jantar (sem carboidrato)").waitFor();
  // Plano B: registra a medição base (65,5 kg / 21,3%) e cria as metas
  await page.getByRole("button", { name: /Ativar Plano B/ }).click();
  await page.getByRole("button", { name: "Ativar", exact: true }).click();
  await toast("Plano B ativado");
  await page.getByText(/Plano B · 62 kg até/).waitFor();
  await page.getByText("21,3%").first().waitFor();
  await page.getByText("Secagem (recomendado)").waitFor();
  for (const t of ["Diário", "Resumo", "Alimentos"]) {
    if (await page.getByRole("link", { name: t, exact: true }).count()) throw new Error(`aba ${t} ainda visível`);
  }
  if (await page.getByRole("button", { name: /Registrar/ }).count()) throw new Error("botão Registrar ainda visível");
  await page.getByRole("button", { name: "Vitamina rápida" }).click();
  await page.getByText("Whey protein").first().waitFor();
  await page.getByRole("button", { name: "Dom", exact: true }).click();
  await page.getByText("Musculação (C · Costas, ombros e braços)").first().waitFor();
  await page.getByRole("button", { name: "Ter", exact: true }).click();
  await page.getByText("Almoço reforçado (dia de 2 treinos)").waitFor();
  await page.getByText("120 g").first().waitFor();
  await page.getByText(/Gramaturas dos alimentos já prontos/).waitFor();
  await page.getByRole("button", { name: "Sáb", exact: true }).click();
  await page.getByText(/Fim de semana: medidas caseiras/).waitFor();
  await page.getByRole("button", { name: "Seg", exact: true }).click();
  // Seg–Qui: jiu-jitsu 7h e 18–19h — pós-treino da noite sempre no cardápio
  if (await page.getByRole("switch").count()) throw new Error("toggle de treino à noite não deveria aparecer");
  await page.getByText("Pós-treino (noite, sem carboidrato)").waitFor();
  await page.getByText("Jantar (sem carboidrato)").waitFor();
  await page.getByText("1–2 h antes do jiu-jitsu da noite (pré-treino)").waitFor();
  await shot("06-cardapio");
  await go("/nutrition/summary");
  await page.waitForURL(BASE + "/nutrition");
});

await step("água +500 ml", async () => {
  await go("/water");
  await page.getByRole("button", { name: /\+500/ }).click();
  await toast("+500 ml");
  await page.getByText("0.50 L").first().waitFor();
});

await step("suplemento: cadastro e marcação", async () => {
  await go("/supplements");
  await page.getByRole("button", { name: "Creatina" }).click();
  await page.getByRole("button", { name: "Salvar" }).click();
  await toast("Salvo com sucesso");
  await page.getByRole("button", { name: "Marcar como tomado" }).click();
  await page.getByText("1/14 dias").waitFor();
});

await step("recuperação: registro e indicador com dados insuficientes", async () => {
  await go("/recovery?new=1");
  await page.getByLabel("Horas de sono").fill("7.5");
  await page.getByRole("button", { name: "Salvar" }).click();
  await toast("Salvo com sucesso");
  await page.getByText("Dados insuficientes").first().waitFor();
  await shot("07-recuperacao");
});

await step("check-in diário", async () => {
  await go("/checkins");
  await page.getByLabel("Observações do dia").fill("Treino bom, leve dor no ombro.");
  await page.getByRole("button", { name: "Salvar check-in" }).click();
  await toast("Check-in salvo");
});

await step("gerar check-in semanal e salvar no histórico", async () => {
  await go("/checkins?tab=reports");
  await page.getByRole("button", { name: "Gerar agora" }).first().click();
  await toast("Relatório gerado");
  await page.getByText("Recomendações práticas").waitFor();
  await page.getByText("Dados ausentes ou insuficientes").waitFor();
  await shot("08-relatorio");
  await page.keyboard.press("Escape");
});

await step("metas iniciais e progresso automático", async () => {
  await go("/goals");
  await page.getByText("Aproximar-se de ~15% de gordura corporal").waitFor();
  await page.getByText("Medir a circunferência abdominal").waitFor();
  await page.getByRole("button", { name: "Marcar como atingida" }).first().waitFor();
  await shot("09-metas");
});

await step("calendário mostra treinos", async () => {
  await go("/calendar");
  await page.getByRole("tab", { name: "Semana" }).click();
  await page.getByText("B · Agachamento e empurrar").first().waitFor();
});

await step("aplicar rotina recomendada substitui a rotina atual", async () => {
  await go("/strength/routine");
  await page.getByRole("button", { name: "Editar" }).first().click();
  await page.getByLabel("Nome").fill("Rotina antiga");
  await page.getByRole("button", { name: "Salvar" }).click();
  await toast("Salvo com sucesso");
  await page.getByRole("button", { name: "Ver e aplicar" }).click();
  await page.getByRole("button", { name: "Aplicar esta rotina" }).click();
  await page.getByRole("button", { name: "Aplicar rotina" }).click();
  await toast("Rotina aplicada");
  await page.getByText("A · Terra e puxada").first().waitFor();
  if (await page.getByText("Rotina antiga").count()) throw new Error("rotina antiga não foi substituída");
  const videos = await page.getByRole("link", { name: /Vídeo de exemplo/ }).count();
  if (videos !== 19) throw new Error(`esperava 19 links de vídeo, veio ${videos}`);
  await shot("13-rotina-forca-basica");
});

await step("histórico de auditoria registra alteração", async () => {
  await go("/history");
  await page.getByRole("tab", { name: "Alterações (auditoria)" }).click();
  await page.getByText("alterado").first().waitFor();
  await page.getByText("criado").first().waitFor();
  await shot("10-historico");
});

await step("upload de foto privada", async () => {
  await go("/body/photos");
  await page.getByRole("button", { name: "Foto" }).first().click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.locator('input[type="file"]').setInputFiles({ name: "frente.png", mimeType: "image/png", buffer: png });
  await page.getByRole("button", { name: "Enviar", exact: true }).click();
  await toast("Foto enviada");
  await page.getByText("1 foto(s)").waitFor();
});

await step("conquistas e consistência", async () => {
  await go("/achievements");
  await page.getByText("Primeiro passo").waitFor();
  await page.getByText("Fita métrica").waitFor();
});

await step("IA sem chave mostra instruções e o app segue funcional", async () => {
  await go("/ai");
  await page.getByText("Integração de IA não configurada").waitFor();
});

await step("configurações: trocar para lb reflete no dashboard", async () => {
  await go("/settings");
  await page.getByRole("tab", { name: "lb" }).click();
  await toast("Unidades atualizadas");
  await go("/");
  // 66,4 kg (registrado no teste) ou 65,5 kg (medição base do Plano B, se for do mesmo dia) em lb
  await page.getByText(/146,4|144,4/).first().waitFor();
  if (await page.getByText(/ativar o Plano B/i).count()) throw new Error("banner do Plano B ainda visível após ativação");
  await go("/settings");
  await page.getByRole("tab", { name: "kg" }).click();
  await toast("Unidades atualizadas");
});

await step("salvar perfil confirma onboarding", async () => {
  await page.getByRole("button", { name: "Salvar perfil" }).click();
  await toast("Perfil atualizado");
  await go("/");
  await page.getByRole("heading", { name: /Olá/ }).waitFor();
  if (await page.getByText("Revise e confirme").count()) throw new Error("aviso de onboarding ainda visível");
  await shot("11-dashboard-final");
});

await step("exportar backup JSON", async () => {
  await go("/settings");
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Backup completo (JSON)" }).click();
  const d = await dl;
  const file = await d.path();
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!json.workout_sets?.length || !json.audit_log?.length) throw new Error("backup incompleto");
});

await step("logout e login", async () => {
  await go("/menu");
  await page.getByRole("button", { name: "Sair da conta" }).click();
  await page.waitForURL(/\/login/);
  await page.getByLabel("E-mail").fill(email);
  await page.locator("#password").fill("errada123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByText("E-mail ou senha incorretos.").waitFor();
  await page.locator("#password").fill("senhaforte123");
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL(BASE + "/");
  await page.getByRole("heading", { name: /Olá/ }).waitFor();
});

await step("isolamento: segundo usuário não vê dados do primeiro", async () => {
  await go("/menu");
  await page.getByRole("button", { name: "Sair da conta" }).click();
  await page.waitForURL(/\/login/);
  await go("/signup");
  await page.getByLabel("E-mail").fill(`outro${Date.now()}@teste.dev`);
  await page.locator("#password").fill("senhaforte123");
  await page.locator("#confirm").fill("senhaforte123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL(BASE + "/");
  await go("/strength");
  await page.getByText("Nenhum treino registrado").waitFor();
  await go("/fights");
  if (await page.getByText("Jiu-jitsu · 60 min").count()) throw new Error("vazamento de dados entre usuários");
});

await step("desktop: layout com sidebar", async () => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await go("/");
  await page.locator("aside").getByText("Evolução corporal").waitFor();
  await shot("12-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
});

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} fluxos OK`);
const relevantErrors = errors.filter((e) => !/401|Failed to load resource/.test(e));
if (relevantErrors.length) {
  console.log("\nErros no navegador:");
  [...new Set(relevantErrors)].slice(0, 20).forEach((e) => console.log(" -", e));
}
process.exit(failed.length ? 1 : 0);
