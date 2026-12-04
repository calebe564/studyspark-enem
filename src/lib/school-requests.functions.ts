// Fluxo "Sou escola": registra a solicitação (school_requests) para análise
// do admin. Não cria a escola nem cobra nada aqui - isso só acontece na
// aprovação (etapa seguinte do módulo). Validação de CNPJ/duplicidade
// acontece no backend, nunca confiando só no frontend.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function onlyDigits(v: string) {
  return v.replace(/\D/g, "");
}

function isValidCNPJ(raw: string): boolean {
  const cnpj = onlyDigits(raw);
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;
  const calc = (len: number) => {
    const nums = cnpj.substring(0, len).split("").map(Number);
    let weight = len - 7;
    let sum = 0;
    for (let i = 0; i < len; i++) {
      sum += nums[i] * weight;
      weight = weight === 2 ? 9 : weight - 1;
    }
    const result = sum % 11;
    return result < 2 ? 0 : 11 - result;
  };
  const d1 = calc(12);
  if (d1 !== Number(cnpj[12])) return false;
  const d2 = calc(13);
  return d2 === Number(cnpj[13]);
}

// CPF com dígito verificador (o CNPJ já tinha; o CPF era só tamanho — M-8).
export function isValidCPF(raw: string): boolean {
  const cpf = onlyDigits(raw);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const calc = (len: number) => {
    const nums = cpf.substring(0, len).split("").map(Number);
    let sum = 0;
    for (let i = 0; i < len; i++) sum += nums[i] * (len + 1 - i);
    const result = sum % 11;
    return result < 2 ? 0 : 11 - result;
  };
  const d1 = calc(9);
  if (d1 !== Number(cpf[9])) return false;
  const d2 = calc(10);
  return d2 === Number(cpf[10]);
}

const schoolDataSchema = z.object({
  cnpj: z.string().refine(isValidCNPJ, "CNPJ inválido"),
  legalName: z.string().trim().min(2).max(200),
  tradeName: z.string().trim().min(2).max(200),
  institutionalEmail: z.string().trim().email(),
  phone: z.string().trim().min(8).max(20),
  zip: z.string().trim().min(8).max(9),
  street: z.string().trim().min(2).max(200),
  number: z.string().trim().min(1).max(20),
  complement: z.string().trim().max(100).optional(),
  district: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().length(2),
  website: z.string().trim().url().optional().or(z.literal("")),
});

const directorDataSchema = z.object({
  fullName: z.string().trim().min(2).max(200),
  cpf: z.string().trim().refine(isValidCPF, "CPF inválido"),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(20),
  roleTitle: z.string().trim().max(100).optional(),
});

export const checkSchoolCnpjAvailable = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ cnpj: z.string() }).parse(d))
  .handler(async ({ data }): Promise<{ available: boolean }> => {
    if (!isValidCNPJ(data.cnpj)) return { available: false };
    const { supabaseAdmin: supabaseAdminTyped } = await import("@/integrations/supabase/client.server");
    // Tabelas de Escolas Parceiras ainda ausentes nos tipos gerados do banco.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabaseAdmin = supabaseAdminTyped as any;
    const digits = onlyDigits(data.cnpj);
    const { data: existing } = await supabaseAdmin
      .from("schools")
      .select("id")
      .eq("cnpj", digits)
      .maybeSingle();
    return { available: !existing };
  });

export const submitSchoolRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        planId: z.string().uuid(),
        billingCycle: z.enum(["monthly", "annual"]),
        studentCountDeclared: z.number().int().min(1).max(100000),
        schoolData: schoolDataSchema,
        directorData: directorDataSchema,
        termsAccepted: z.literal(true),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin: supabaseAdminTyped } = await import("@/integrations/supabase/client.server");
    // Tabelas de Escolas Parceiras ainda ausentes nos tipos gerados do banco.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabaseAdmin = supabaseAdminTyped as any;

    // Confere duplicidade de CNPJ de novo no servidor (nunca confia só na
    // checagem anterior feita no passo do formulário).
    const cnpjDigits = onlyDigits(data.schoolData.cnpj);
    const { data: existingSchool } = await supabaseAdmin
      .from("schools")
      .select("id")
      .eq("cnpj", cnpjDigits)
      .maybeSingle();
    if (existingSchool) {
      throw new Response("Já existe uma escola cadastrada com este CNPJ.", { status: 409 });
    }

    const { data: plan, error: planError } = await supabaseAdmin
      .from("school_plans")
      .select("id, student_limit, is_active")
      .eq("id", data.planId)
      .maybeSingle();
    if (planError || !plan || !plan.is_active) {
      throw new Response("Plano inválido ou indisponível.", { status: 400 });
    }
    if (plan.student_limit !== null && data.studentCountDeclared > plan.student_limit) {
      throw new Response("A quantidade de alunos informada é maior que o limite deste plano.", {
        status: 400,
      });
    }

    const { data: row, error } = await supabaseAdmin
      .from("school_requests")
      .insert({
        requester_user_id: context.userId,
        plan_id: data.planId,
        billing_cycle: data.billingCycle,
        student_count_declared: data.studentCountDeclared,
        school_data: { ...data.schoolData, cnpj: cnpjDigits },
        director_data: data.directorData,
        terms_accepted_at: new Date().toISOString(),
        status: "submitted",
      })
      .select("id")
      .single();
    if (error) throw new Response(error.message, { status: 500 });

    return { requestId: row.id as string };
  });
