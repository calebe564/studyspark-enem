// Venda de cursos do marketplace: a plataforma cobra o aluno (Stripe) e
// registra a venda com a comissão; o professor recebe o líquido via saque.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function stripeErr(e: unknown): string {
  const err = e as { raw?: { message?: string }; message?: string };
  return err?.raw?.message ?? err?.message ?? "Falha ao iniciar o pagamento.";
}

export const getMyCourseAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ courseId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: course } = await supabaseAdmin
      .from("courses").select("teacher_id").eq("id", data.courseId).maybeSingle();
    if (course?.teacher_id === context.userId) return { owned: true, isOwner: true };
    const { data: sale } = await supabaseAdmin
      .from("teacher_sales").select("id")
      .eq("course_id", data.courseId).eq("student_id", context.userId).eq("status", "paid")
      .limit(1).maybeSingle();
    return { owned: !!sale, isOwner: false };
  });

/** Matrícula gratuita: cursos gratuitos não passam pelo Stripe — a matrícula
 *  cria o registro em `teacher_sales` (status `paid`, valor zero) para que o
 *  aluno consiga assistir. Sem isso, cursos gratuitos eram inassistíveis. */
export const enrollFreeCourse = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ courseId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: course } = await supabaseAdmin
      .from("courses")
      .select("id,teacher_id,is_free,price_cents,status")
      .eq("id", data.courseId).maybeSingle();
    if (!course || course.status !== "published") return { error: "Curso indisponível." };
    if (!course.is_free && (course.price_cents ?? 0) >= 50) return { error: "Este curso é pago." };
    if (course.teacher_id === context.userId) return { error: "Você é o professor deste curso." };
    const { data: already } = await supabaseAdmin
      .from("teacher_sales").select("id")
      .eq("course_id", course.id).eq("student_id", context.userId).eq("status", "paid")
      .limit(1).maybeSingle();
    if (already) return { ok: true };
    const { error } = await supabaseAdmin.from("teacher_sales").insert({
      teacher_id: course.teacher_id,
      course_id: course.id,
      student_id: context.userId,
      gross_cents: 0,
      discount_cents: 0,
      platform_fee_cents: 0,
      net_cents: 0,
      status: "paid",
      external_ref: `free-enrollment:${course.id}:${context.userId}`,
    } as never);
    if (error && error.code !== "23505") return { error: "Não foi possível concluir a matrícula." };
    if (!error) {
      const { data: c } = await supabaseAdmin.from("courses").select("total_students").eq("id", course.id).maybeSingle();
      await supabaseAdmin.from("courses")
        .update({ total_students: ((c as { total_students?: number } | null)?.total_students ?? 0) + 1 } as never)
        .eq("id", course.id);
    }
    return { ok: true };
  });

export const createCourseCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      courseId: z.string().uuid(),
      returnUrl: z.string().url().max(2048),
      environment: z.enum(["sandbox", "live"]),
    }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ clientSecret: string } | { error: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: course } = await supabaseAdmin
      .from("courses")
      .select("id,title,teacher_id,price_cents,is_free,status,slug")
      .eq("id", data.courseId).maybeSingle();
    if (!course || course.status !== "published") return { error: "Curso indisponível para compra." };
    if (course.is_free || (course.price_cents ?? 0) < 50) return { error: "Este curso é gratuito." };
    if (course.teacher_id === context.userId) return { error: "Você é o professor deste curso." };

    const ret = new URL(data.returnUrl);
    const reqOrigin = (await import("@tanstack/react-start/server")).getRequest()?.headers.get("origin");
    if (reqOrigin && ret.origin !== reqOrigin) return { error: "Endereço de retorno inválido." };

    const { data: already } = await supabaseAdmin
      .from("teacher_sales").select("id")
      .eq("course_id", course.id).eq("student_id", context.userId).eq("status", "paid")
      .limit(1).maybeSingle();
    if (already) return { error: "Você já comprou este curso." };

    try {
      const { createStripeClient } = await import("@/lib/stripe.server");
      const stripe = createStripeClient(data.environment);
      const email = typeof context.claims.email === "string" ? context.claims.email : undefined;
      const found = await stripe.customers.search({ query: `metadata['userId']:'${context.userId}'`, limit: 1 });
      const customer = found.data[0]?.id
        ?? (await stripe.customers.create({ ...(email && { email }), metadata: { userId: context.userId } })).id;

      const meta = {
        kind: "course",
        userId: context.userId,
        courseId: course.id,
        teacherId: course.teacher_id,
      };
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer,
        line_items: [{
          price_data: {
            currency: "brl",
            product_data: { name: course.title },
            unit_amount: course.price_cents,
          },
          quantity: 1,
        }],
        payment_intent_data: { description: `Curso: ${course.title}`, metadata: meta },
        metadata: meta,
      } as never);
      return { clientSecret: (session as { client_secret?: string }).client_secret ?? "" };
    } catch (e) {
      console.error("course checkout failed", e);
      return { error: stripeErr(e) };
    }
  });
