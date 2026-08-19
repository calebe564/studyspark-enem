// Etapa 13 - Certificados personalizados do professor.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";

export type CertTemplate = {
  id: string;
  teacher_id: string;
  course_id: string | null;
  name: string;
  signature_name: string;
  signature_title: string;
  primary_color: string;
  secondary_color: string;
  body_text: string;
  logo_url: string | null;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type IssuedCertificate = {
  id: string;
  teacher_id: string;
  student_id: string;
  course_id: string | null;
  template_id: string | null;
  student_name: string;
  course_title: string;
  final_score: number | null;
  completed_at: string;
  verification_code: string;
  status: "issued" | "revoked";
  created_at: string;
};

// -------- TEMPLATES --------
export const listCertTemplates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CertTemplate[]> => {
    const { data, error } = await context.supabase
      .from("teacher_certificate_templates")
      .select("*")
      .eq("teacher_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as CertTemplate[];
  });

const templateSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  course_id: z.string().uuid().nullable().optional(),
  signature_name: z.string().trim().max(120).default(""),
  signature_title: z.string().trim().max(120).default("Professor(a)"),
  primary_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#2E3EE8"),
  secondary_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#5B2AE8"),
  body_text: z.string().trim().min(10).max(2000),
  logo_url: z.string().url().nullable().optional(),
  is_active: z.boolean().default(true),
  is_default: z.boolean().default(false),
});

export const upsertCertTemplate = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => templateSchema.parse(d))
  .handler(async ({ context, data }) => {
    const payload = { ...data, teacher_id: context.userId };
    if (data.is_default) {
      await context.supabase
        .from("teacher_certificate_templates")
        .update({ is_default: false })
        .eq("teacher_id", context.userId);
    }
    if (data.id) {
      const { error } = await context.supabase
        .from("teacher_certificate_templates")
        .update(payload)
        .eq("id", data.id)
        .eq("teacher_id", context.userId);
      if (error) throw error;
      return { id: data.id };
    }
    const { data: row, error } = await context.supabase
      .from("teacher_certificate_templates")
      .insert(payload)
      .select("id")
      .single();
    if (error) throw error;
    return { id: row.id };
  });

export const deleteCertTemplate = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("teacher_certificate_templates")
      .delete()
      .eq("id", data.id)
      .eq("teacher_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

// -------- ISSUED --------
export const listIssuedCertificates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<IssuedCertificate[]> => {
    const { data, error } = await context.supabase
      .from("teacher_certificates_issued")
      .select("*")
      .eq("teacher_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return (data ?? []) as IssuedCertificate[];
  });

export const issueCertificate = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({
      student_id: z.string().uuid().nullable().optional(),
      student_name: z.string().trim().min(2).max(200),
      course_id: z.string().uuid().nullable().optional(),
      course_title: z.string().trim().min(2).max(200),
      template_id: z.string().uuid().nullable().optional(),
      final_score: z.number().min(0).max(100).nullable().optional(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    // Fallback: sem aluno vinculado, usamos o próprio professor (registro manual).
    const student_id = data.student_id ?? context.userId;
    const { data: row, error } = await context.supabase
      .from("teacher_certificates_issued")
      .insert({
        teacher_id: context.userId,
        student_id,
        student_name: data.student_name,
        course_id: data.course_id ?? null,
        course_title: data.course_title,
        template_id: data.template_id ?? null,
        final_score: data.final_score ?? null,
      })
      .select("*")
      .single();
    if (error) throw error;
    return row as IssuedCertificate;
  });

export const revokeCertificate = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("teacher_certificates_issued")
      .update({ status: "revoked" })
      .eq("id", data.id)
      .eq("teacher_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });
