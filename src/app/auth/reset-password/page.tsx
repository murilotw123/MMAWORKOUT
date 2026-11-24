"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Input, Label } from "@/components/ui/form";
import { Button, InfoNote } from "@/components/ui/primitives";
import { getSupabase } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("A senha deve ter pelo menos 8 caracteres.");
    if (password !== confirm) return setError("As senhas não coincidem.");
    setBusy(true);
    const sb = getSupabase();
    const { error } = await sb.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(/session/i.test(error.message) ? "Link expirado. Solicite um novo e-mail de recuperação." : error.message);
    await sb.auth.signOut();
    router.replace("/login?reset=ok");
  };

  return (
    <AuthCard title="Nova senha" subtitle="Defina uma nova senha para sua conta.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="password">Nova senha</Label>
          <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="confirm">Confirmar senha</Label>
          <Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {error && <InfoNote tone="red">{error}</InfoNote>}
        <Button type="submit" className="w-full" size="lg" loading={busy}>
          Salvar nova senha
        </Button>
      </form>
    </AuthCard>
  );
}
