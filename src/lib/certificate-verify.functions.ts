// Verificação pública de certificado de curso.
// O PDF do certificado diz "Verifique em .../certificados/verificar?codigo=PRVZ-...":
// esta função responde sem login (o código é a credencial — 8 hex, 32 bits) e
// devolve só o necessário para conferir autenticidade: curso, aluno e data.
// Não expõe e-mail, user_id nem nenhum outro dado da conta.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Formato do código emitido em course-progress.functions.ts: PRVZ-XXXXXXXX. */
export function isValidCertificateCode(code: string): boolean {
  return /^PRVZ-[0-9A-F]{8}$/.test(code.trim().toUpperCase());
}

export type CertificateVerification =
  | {
      valid: true;
      code: string;
      courseTitle: string;
      studentName: string;
      issuedAt: string;
    }
  | { valid: false };

export const verifyCertificate = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ code: z.string().trim().max(20) }).parse(d))
  .handler(async ({ data }): Promise<CertificateVerification> => {
    const code = data.code.trim().toUpperCase();
    if (!isValidCertificateCode(code)) return { valid: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: cert } = await supabaseAdmin
      .from("course_certificates")
      .select("certificate_code, issued_at, course_id, user_id")
      .eq("certificate_code", code)
      .maybeSingle();
    if (!cert) return { valid: false };
    const [{ data: course }, { data: profile }] = await Promise.all([
      supabaseAdmin
        .from("courses")
        .select("title")
        .eq("id", cert.course_id as string)
        .maybeSingle(),
      supabaseAdmin
        .from("profiles")
        .select("display_name")
        .eq("id", cert.user_id as string)
        .maybeSingle(),
    ]);
    return {
      valid: true,
      code,
      courseTitle: (course?.title as string | undefined) ?? "Curso",
      studentName: (profile?.display_name as string | undefined) ?? "Aluno(a)",
      issuedAt: cert.issued_at as string,
    };
  });
