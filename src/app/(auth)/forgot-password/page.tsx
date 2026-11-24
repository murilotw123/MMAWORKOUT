"use client";
import Link from "next/link";
import { useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Input, Label } from "@/components/ui/form";
import { Button, InfoNote } from "@/components/ui/primitives";
import { getSupabase } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Informe um e-mail válido.");
    setBusy(true);
    const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
    });
    setBusy(false);
    if (error) return setError(error.message);
    setSent(true);
  };

  return (
    <AuthCard title="Recuperar senha" subtitle="Enviaremos um link para você criar uma nova senha." footer={<Link href="/login" className="text-accent">Voltar ao login</Link>}>
      {sent ? (
        <InfoNote tone="green">Se houver uma conta com {email}, você receberá um e-mail com o link de redefinição.</InfoNote>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {error && <InfoNote tone="red">{error}</InfoNote>}
          <Button type="submit" className="w-full" size="lg" loading={busy}>
            Enviar link
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
