// Planos comerciais das Escolas Parceiras. Vêm 100% do banco (school_plans),
// nunca hardcoded no frontend — o admin edita preço/limite/descrição sem
// precisar de deploy. Alterar um plano aqui NUNCA muda o preço de um
// contrato já assinado (o contrato guarda o próprio snapshot do preço).
import { createServerFn } from "@tanstack/react-start";

export type SchoolPlan = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  student_limit: number | null;
  price_monthly_cents: number | null;
  price_annual_cents: number | null;
  is_custom_quote: boolean;
  is_featured: boolean;
};

export const listSchoolPlans = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ plans: SchoolPlan[] }> => {
    const { supabaseAdmin: supabaseAdminTyped } = await import("@/integrations/supabase/client.server");
    // Tabelas de Escolas Parceiras ainda ausentes nos tipos gerados do banco.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabaseAdmin = supabaseAdminTyped as any;
    const { data, error } = await supabaseAdmin
      .from("school_plans")
      .select(
        "id, slug, name, tagline, student_limit, price_monthly_cents, price_annual_cents, is_custom_quote, is_featured",
      )
      .eq("is_active", true)
      .order("display_order", { ascending: true });
    if (error) throw new Response(error.message, { status: 500 });
    return { plans: (data ?? []) as SchoolPlan[] };
  },
);

/** Sugere o plano mais barato cujo limite comporta a quantidade informada. */
export const recommendSchoolPlan = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const studentCount = (d as { studentCount?: number })?.studentCount;
    if (
      typeof studentCount !== "number" ||
      !Number.isInteger(studentCount) ||
      studentCount < 1 ||
      studentCount > 100000
    ) {
      throw new Error("Quantidade de alunos inválida");
    }
    return { studentCount };
  })
  .handler(async ({ data }): Promise<{ plan: SchoolPlan | null }> => {
    const { supabaseAdmin: supabaseAdminTyped } = await import("@/integrations/supabase/client.server");
    // Tabelas de Escolas Parceiras ainda ausentes nos tipos gerados do banco.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabaseAdmin = supabaseAdminTyped as any;
    const { data: plans, error } = await supabaseAdmin
      .from("school_plans")
      .select(
        "id, slug, name, tagline, student_limit, price_monthly_cents, price_annual_cents, is_custom_quote, is_featured",
      )
      .eq("is_active", true)
      .order("display_order", { ascending: true });
    if (error) throw new Response(error.message, { status: 500 });

    const typed = (plans ?? []) as SchoolPlan[];
    const fit = typed.find((p) => p.student_limit !== null && p.student_limit >= data.studentCount);
    // Se nenhum plano com limite fixo comporta, cai no plano "Rede" (sob consulta).
    const fallback = typed.find((p) => p.is_custom_quote) ?? null;
    return { plan: fit ?? fallback };
  });
