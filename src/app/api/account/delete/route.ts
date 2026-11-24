import { NextResponse } from "next/server";
import { PHOTO_BUCKET } from "@/lib/env";
import { getAdminSupabase, getServerSupabase } from "@/lib/supabase/server";

const TABLES = [
  "workout_sets", "template_exercises", "workout_sessions", "workout_templates", "exercises",
  "supplement_logs", "supplements", "goal_updates", "goals", "food_logs", "meal_templates", "food_items",
  "body_measurements", "progress_photos", "fight_sessions", "competitions", "water_logs", "recovery_logs",
  "cardio_sessions", "daily_checkins", "reports", "calendar_events", "ai_messages",
];

/**
 * Exclui todos os dados do usuário: arquivos de fotos, linhas de todas as tabelas
 * e — se a SUPABASE_SERVICE_ROLE_KEY estiver configurada — a própria conta de autenticação
 * (o que também remove perfil e auditoria por cascade).
 */
export async function POST(req: Request) {
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== "EXCLUIR") return NextResponse.json({ error: "Confirmação inválida." }, { status: 400 });

  // 1) Fotos no Storage (pasta do usuário)
  const paths: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data: files, error } = await supabase.storage.from(PHOTO_BUCKET).list(user.id, { limit: 1000, offset });
    if (error) break;
    paths.push(...(files ?? []).map((f) => `${user.id}/${f.name}`));
    if (!files || files.length < 1000) break;
  }
  for (let i = 0; i < paths.length; i += 100) {
    await supabase.storage.from(PHOTO_BUCKET).remove(paths.slice(i, i + 100));
  }

  // 2) Conta de autenticação (cascade remove tudo, inclusive perfil e auditoria)
  const admin = getAdminSupabase();
  if (admin) {
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) return NextResponse.json({ error: `Falha ao excluir conta: ${error.message}` }, { status: 500 });
    await supabase.auth.signOut();
    return NextResponse.json({ deleted: "account" });
  }

  // 3) Sem service role: apaga todos os dados acessíveis pelo próprio usuário
  for (const t of TABLES) {
    const { error } = await supabase.from(t).delete().eq("user_id", user.id);
    if (error) return NextResponse.json({ error: `Falha ao excluir ${t}: ${error.message}` }, { status: 500 });
  }
  await supabase.auth.signOut();
  return NextResponse.json({
    deleted: "data",
    note: "Todos os registros e fotos foram excluídos. A conta de login permanece porque SUPABASE_SERVICE_ROLE_KEY não está configurada no servidor; remova-a no painel do Supabase (Authentication → Users) se desejar.",
  });
}
