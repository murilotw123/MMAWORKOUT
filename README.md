# PROJECT 15

Sistema pessoal de evolução física e performance: composição corporal, musculação, jiu-jitsu, Muay Thai, nutrição, hidratação, suplementação, recuperação, metas, check-ins e um Personal IA. O app foi pensado primeiro para o celular e pode ser instalado como PWA.

> Princípios: nunca inventar dados, separar medições de estimativas, usar médias móveis em vez de pesagens isoladas, considerar a carga total (lutas + musculação + cardio), evitar déficits agressivos e excesso de treino, e sinalizar quando faltam dados.

---

## Arquitetura

| Camada | Tecnologia |
| --- | --- |
| Front-end | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4 |
| Dados no cliente | TanStack Query (cache, carregamento e invalidação), cliente Supabase com sessão em cookies (`@supabase/ssr`) |
| Autenticação | Supabase Auth (e-mail e senha, recuperação de senha, sessão persistente renovada em `src/proxy.ts`) |
| Banco | Supabase PostgreSQL com **RLS em todas as tabelas**, FKs compostas `(id, user_id)` e auditoria por triggers |
| Arquivos | Supabase Storage, bucket **privado** `progress-photos` (pasta = id do usuário, acesso por links assinados) |
| Gráficos | Recharts, com paleta validada para daltonismo no tema escuro |
| IA | Rota de servidor `/api/ai` com o SDK da Anthropic. A chave fica só no servidor e a resposta chega em streaming |
| Base nutricional | Open Food Facts via `/api/food-search` (valores ausentes continuam ausentes) e um banco de alimentos editável |
| Hospedagem | Vercel (recomendado) ou qualquer host Node 20.9+ |

```
src/
  app/(auth)/            login, cadastro, recuperação de senha
  app/(app)/             módulos (dashboard, corpo, treinos, lutas, nutrição...)
  app/api/               ai, food-search, account/delete
  app/auth/              callbacks de e-mail (PKCE e token_hash), redefinição de senha
  components/            design system (ui/), gráficos, formulários
  lib/analytics/         motor de análises puro e testado (tendências, força, recuperação...)
  lib/data/              busca paginada e hooks de leitura/escrita
  lib/ai/                contexto estruturado e prompt do Personal IA
  proxy.ts               renova a sessão e protege as rotas privadas
supabase/
  migrations/            schema completo (tabelas, RLS, auditoria, seed, storage)
  tests/                 testes de RLS em Postgres
tests/e2e/               servidor de teste e roteiro Playwright
```

### Motor de análises (`src/lib/analytics`)
- **Peso:** média móvel de 7 dias exigindo pelo menos 3 pesagens; a tendência usa regressão linear e exige pelo menos 5 registros em 10 dias ou mais. Estimativas nunca entram na tendência.
- **Massa magra:** calculada como peso × (1 − %gordura), apenas com medições reais feitas com até 7 dias de diferença. Sempre aparece rotulada como estimativa.
- **Força:** 1RM estimado pela fórmula de Epley, recordes pessoais, volume, e classificação em evoluindo, estável, estagnado (4 sessões em 21 dias ou mais sem recorde) ou em queda.
- **Progressão:** dupla progressão conservadora. A carga só sobe com a sua confirmação ("Aplicar") e a sugestão fica suspensa quando a recuperação está vermelha.
- **Carga de treino:** duração × esforço (session-RPE) somando lutas, musculação e cardio. Compara os últimos 7 dias com a média de 28 dias (ACWR) e só faz isso com 21 dias de histórico ou mais.
- **Recuperação (verde, amarelo ou vermelho):** regras transparentes que levam em conta sono, qualidade do sono, fadiga, dor, estresse, motivação, FC de repouso comparada à sua linha de base, carga e desempenho nas lutas. Vermelho exige sinais persistentes. Cada classificação lista os fatores que a justificam.
- **Nutrição:** médias calculadas só com os dias registrados (dia sem registro não conta como zero). A manutenção estimada exige 14 dias completos e 8 pesagens; a meta sugerida é moderada (déficit de 10–15%) e só é aplicada com confirmação.
- **Cardio adicional:** sugerido apenas quando há poucas lutas na semana, a carga está normal e a recuperação está boa.
- **Gamificação:** recompensa regularidade e equilíbrio, nunca volume. Treinos acima do planejado não contam pontos.

---

## Configuração (passo a passo)

### 1. Supabase
1. Crie um projeto em [supabase.com](https://supabase.com) (o plano gratuito basta).
2. Abra **SQL Editor**, cole o conteúdo de `supabase/migrations/20261124000000_init.sql` e clique em **Run**. Isso cria as tabelas, o RLS, a auditoria, o bucket privado de fotos e o gatilho que monta o perfil inicial do PROJECT 15 no cadastro (165 cm, ~65 kg *estimado*, ~20% *estimado*, meta de ~15%, rotina Upper A / Lower A / Upper B / Lower B, proteína 120–140 g, plano de 9 meses).
   - Alternativa com o Supabase CLI: `supabase link --project-ref <ref>` e depois `supabase db push`.
3. Em **Authentication → URL Configuration**:
   - **Site URL:** a URL do app (ex.: `https://project15.vercel.app`).
   - **Redirect URLs:** `https://SEU-DOMINIO/auth/callback` e, para desenvolvimento, `http://localhost:3000/auth/callback`.
4. (Opcional) Em **Authentication → Providers → Email**, desative "Confirm email" se quiser entrar logo após o cadastro.
5. Em **Project Settings → API**, copie a **Project URL**, a **anon public key** e, se for usar, a **service_role key**.

### 2. Variáveis de ambiente
Copie `.env.example` para `.env.local` e preencha:

| Variável | Obrigatória | Uso |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | sim | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sim | chave pública (protegida pelo RLS) |
| `ANTHROPIC_API_KEY` | não | ativa o Personal IA (crie em console.anthropic.com) |
| `AI_MODEL` | não | modelo da IA (padrão `claude-opus-5-5`) |
| `SUPABASE_SERVICE_ROLE_KEY` | não | permite que "Excluir conta" remova também o login. **Use só no servidor.** |

Sem `ANTHROPIC_API_KEY`, o restante do app funciona normalmente e a tela de IA mostra como ativá-la.

### 3. Rodar localmente
```bash
npm install
npm run dev        # http://localhost:3000
```

### 4. Deploy na Vercel
1. Importe o repositório em [vercel.com/new](https://vercel.com/new); o framework Next.js é detectado sozinho.
2. Cadastre as variáveis de ambiente acima em **Settings → Environment Variables**.
3. Faça o deploy e adicione a URL final em *Site URL* e *Redirect URLs* no Supabase (passo 1.3).
4. No celular, abra o app e use **Compartilhar → Adicionar à Tela de Início** (iOS) ou **Instalar app** (Android/Chrome).

---

## Testes

| Comando | O que valida |
| --- | --- |
| `npm test` | 26 testes unitários do motor de análises (tendências, estimativas, PRs, estagnação, progressão, ACWR, recuperação, nutrição, consistência, relatórios) |
| `npm run test:db` | aplica a migração em um Postgres 16 temporário e testa o isolamento entre usuários (RLS de leitura, escrita, update e delete, FKs compostas, auditoria somente leitura, storage, acesso anônimo bloqueado, exclusão em cascata) |
| `npm run test:e2e` | 28 fluxos de ponta a ponta com Playwright no tamanho de tela de um celular (cadastro, peso, avaliação completa, treino com séries e edição, luta, diário alimentar, água, suplementos, recuperação, check-in, relatório semanal, metas, calendário, auditoria, upload de foto, unidades kg/lb, exportação, login/logout e isolamento entre duas contas) |
| `npm run lint` / `npm run typecheck` | ESLint e TypeScript |

**Como rodar os testes E2E localmente** (requer Postgres 16 e Chromium com Playwright):
```bash
npm run e2e:db                                   # Postgres em 127.0.0.1:54329 com o schema
npm run e2e:mock &                               # servidor que emula Auth/REST/Storage do Supabase sobre esse Postgres
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=test npm run build
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=test npx next start &
npm run test:e2e
```
O servidor de teste aplica `SET ROLE authenticated` e `request.jwt.claim.sub` a cada requisição, então as políticas RLS, os triggers e o seed reais são exercitados. Ele serve apenas para testes; em produção o app usa o Supabase de verdade.

---

## Segurança e privacidade
- RLS habilitado e forçado em todas as tabelas: cada usuário lê e escreve apenas as próprias linhas. Usuários anônimos não acessam nada.
- FKs compostas impedem referenciar registros de outra conta, mesmo conhecendo o id.
- A auditoria (`audit_log`) é gravada por triggers `security definer` e é somente leitura para o dono. Nenhum dado é apagado automaticamente.
- As fotos ficam em bucket privado e só são exibidas por URLs assinadas válidas por 1 hora.
- As chaves de IA e de service role existem apenas no servidor. A IA recebe um resumo dos dados sem nome, e-mail ou fotos.
- O `localStorage` guarda apenas preferências (período selecionado, botões rápidos de água, lembretes dispensados).
- Cabeçalhos de segurança configurados em `next.config.ts`.

## Notificações
Os lembretes (check-in diário e semanal, água, suplementos) são configurados em **Configurações**. Eles aparecem dentro do app e, com permissão do navegador, como notificação do sistema quando o app é aberto. Para receber push com o app fechado, é preciso integrar um serviço de push (Web Push com chaves VAPID e uma função agendada). Essa integração não foi implementada para não depender de infraestrutura extra.

## Exportação e exclusão
- **Configurações → Exportar:** backup completo em JSON (todas as tabelas, incluindo a auditoria) ou CSV por tabela.
- **Configurações → Excluir conta:** remove fotos, registros e, com `SUPABASE_SERVICE_ROLE_KEY`, também o login.

## Aviso
O PROJECT 15 organiza e analisa os seus registros. Ele não é um dispositivo médico, não faz diagnóstico e não prescreve doses. Indicadores como recuperação, massa magra e manutenção calórica são estimativas e aparecem identificados como tal.
