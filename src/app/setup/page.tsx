import { isSupabaseConfigured } from "@/lib/env";

export const metadata = { title: "Configuração" };

export default function SetupPage() {
  return (
    <div className="mx-auto max-w-xl px-5 py-12">
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold">
        PROJECT <span className="text-accent">15</span> · Configuração
      </h1>
      {isSupabaseConfigured ? (
        <p className="mt-4 text-sm text-accent">Supabase configurado. Acesse <a className="underline" href="/login">/login</a>.</p>
      ) : (
        <div className="mt-6 space-y-4 text-sm leading-6 text-muted">
          <p>O aplicativo precisa de um projeto Supabase (autenticação, banco e armazenamento de fotos). Nenhum dado é salvo no navegador como substituto do banco.</p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>Crie um projeto gratuito em <span className="text-fg">supabase.com</span>.</li>
            <li>No SQL Editor, execute o arquivo <code className="text-fg">supabase/migrations/20261124000000_init.sql</code>.</li>
            <li>
              Defina as variáveis de ambiente <code className="text-fg">NEXT_PUBLIC_SUPABASE_URL</code> e <code className="text-fg">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (Project Settings → API) no arquivo <code className="text-fg">.env.local</code> ou na hospedagem.
            </li>
            <li>Opcional: <code className="text-fg">ANTHROPIC_API_KEY</code> para o Personal IA e <code className="text-fg">SUPABASE_SERVICE_ROLE_KEY</code> para excluir a conta de autenticação.</li>
            <li>Reinicie o servidor. Detalhes no README.</li>
          </ol>
        </div>
      )}
    </div>
  );
}
