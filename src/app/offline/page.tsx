import Link from "next/link";

export const metadata = { title: "Sem conexão" };

export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="font-[family-name:var(--font-display)] text-2xl font-bold">
        PROJECT <span className="text-accent">15</span>
      </div>
      <p className="mt-4 text-sm text-muted">Você está sem conexão. Os dados ficam no banco de dados na nuvem — reconecte para registrar e consultar.</p>
      <Link href="/" className="mt-6 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-black">
        Tentar novamente
      </Link>
    </div>
  );
}
