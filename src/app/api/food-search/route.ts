import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

export type FoodSearchResult = {
  external_id: string;
  name: string;
  brand: string | null;
  serving_size: number;
  serving_unit: string;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
};

type OffProduct = {
  code?: string;
  product_name?: string;
  product_name_pt?: string;
  brands?: string;
  nutriments?: Record<string, number | string | undefined>;
};

function num(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : null;
}

/**
 * Busca na base pública Open Food Facts (valores por 100 g/ml).
 * Valores ausentes na base permanecem nulos — nada é inventado.
 */
export async function GET(req: NextRequest) {
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 2) return NextResponse.json({ results: [] });

  const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
  url.searchParams.set("search_terms", q);
  url.searchParams.set("search_simple", "1");
  url.searchParams.set("action", "process");
  url.searchParams.set("json", "1");
  url.searchParams.set("page_size", "25");
  url.searchParams.set("fields", "code,product_name,product_name_pt,brands,nutriments");
  url.searchParams.set("lc", "pt");

  try {
    const res = await fetch(url, { headers: { "User-Agent": "Project15/1.0 (personal fitness tracker)" }, next: { revalidate: 86400 }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { products?: OffProduct[] };
    const results: FoodSearchResult[] = (json.products ?? [])
      .map((p) => {
        const n = p.nutriments ?? {};
        return {
          external_id: p.code ?? "",
          name: (p.product_name_pt || p.product_name || "").trim(),
          brand: p.brands?.split(",")[0]?.trim() || null,
          serving_size: 100,
          serving_unit: "g",
          kcal: num(n["energy-kcal_100g"]),
          protein_g: num(n["proteins_100g"]),
          carbs_g: num(n["carbohydrates_100g"]),
          fat_g: num(n["fat_100g"]),
        };
      })
      .filter((r) => r.name && r.external_id);
    return NextResponse.json({ results, source: "Open Food Facts (openfoodfacts.org) — dados colaborativos; confira o rótulo." });
  } catch (e) {
    return NextResponse.json({ error: `Não foi possível consultar a base nutricional (${e instanceof Error ? e.message : "erro"}). Use o cadastro manual.` }, { status: 502 });
  }
}
