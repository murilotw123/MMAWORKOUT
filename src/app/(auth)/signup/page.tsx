"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { Input, Label } from "@/components/ui/form";
import { Button, InfoNote } from "@/components/ui/primitives";
import { getSupabase } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Informe um e-mail válido.");
    if (password.length < 8) return setError("A senha deve ter pelo menos 8 caracteres.");
    if (password !== confirm) return setError("As senhas não coincidem.");
    setBusy(true);
    const { data, error } = await getSupabase().auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: name.trim() || undefined }, emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) return setError(/already registered/i.test(error.message) ? "Este e-mail já está cadastrado." : error.message);
    if (data.session) {
      router.replace("/");
      router.refresh();
    } else setSent(true);
  };

  if (sent) {
    return (
      <AuthCard title="Confirme seu e-mail" subtitle={`Enviamos um link de confirmação para ${email}.`} footer={<Link href="/login" className="text-accent">Voltar ao login</Link>}>
        <InfoNote>Abra o link no mesmo dispositivo para entrar automaticamente. Verifique também a caixa de spam.</InfoNote>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Criar conta"
      subtitle="Seu perfil inicial do PROJECT 15 será criado com os dados de referência, que você pode editar a qualquer momento."
      footer={
        <>
          Já tem conta?{" "}
          <Link href="/login" className="font-medium text-accent">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <Label htmlFor="name">Nome (opcional)</Label>
          <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="email" required>E-mail</Label>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="password" required>Senha</Label>
          <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="mt-1 text-[11px] text-subtle">Mínimo de 8 caracteres.</p>
        </div>
        <div>
          <Label htmlFor="confirm" required>Confirmar senha</Label>
          <Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {error && <InfoNote tone="red">{error}</InfoNote>}
        <Button type="submit" className="w-full" size="lg" loading={busy}>
          Criar conta
        </Button>
      </form>
    </AuthCard>
  );
}
