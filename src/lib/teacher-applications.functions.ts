// Server functions para o sistema de candidatura a professor.
// Aluno: pode criar/atualizar/visualizar sua candidatura, fazer upload
// de currículo e vídeo de apresentação. Admin: lista, aprova, rejeita,
// suspende. A aprovação concede o papel `teacher` via trigger no DB.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ensureAdmin, ensureSuperAdmin, isSuperAdmin } from "./role-guard.server";

const STATUS = z.enum(["em_analise", "aprovado", "rejeitado", "suspenso"]);
const SEX = z.enum(["masculino", "feminino", "outro", "prefiro_nao_dizer"]);
const FILE_KIND = z.enum(["resume", "video", "id_front", "id_back"]);

const bankInfoSchema = z.object({
  bank_name: z.string().trim().min(2).max(80),
  account_type: z.enum(["corrente", "poupanca"]),
  agency: z.string().trim().min(1).max(20),
  account: z.string().trim().min(1).max(40),
  holder_name: z.string().trim().min(2).max(120),
  holder_document: z.string().trim().min(11).max(20),
  pix_key: z.string().trim().max(120).optional().nullable(),
});

const applicationInput = z.object({
  full_name: z.string().trim().min(2).max(120),
  specialty: z.string().trim().min(2).max(120),
  experience_years: z.number().int().min(0).max(80),
  experience_summary: z.string().trim().min(20).max(2000),
  education: z.string().trim().min(2).max(500),
  resume_url: z.string().url().max(500).nullable().optional(),
  video_url: z.string().url().max(500).nullable().optional(),
  links: z.record(z.string(), z.string().url().max(500)).optional(),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  sex: SEX,
  phone: z.string().trim().min(8).max(20),
  bank_info: bankInfoSchema,
});

export type TeacherApplication = {
  id: string;
  user_id: string;
  full_name: string;
  specialty: string;
  experience_years: number;
  experience_summary: string;
  education: string;
  resume_url: string | null;
  video_url: string | null;
  links: Record<string, string>;
  status: "em_analise" | "aprovado" | "rejeitado" | "suspenso";
  review_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  email?: string | null;
  birth_date: string | null;
  sex: "masculino" | "feminino" | "outro" | "prefiro_nao_dizer" | null;
  phone: string | null;
  bank_info: Record<string, any>;
};

/**
 * Quem pode editar/enviar arquivos na candidatura.
 * BUG CORRIGIDO (2026-12-04): o e-mail de reprovação diz "Você poderá se
 * candidatar novamente no futuro", mas o servidor bloqueava qualquer
 * edição quando status != 'em_analise' — o reprovado ficava travado para
 * sempre (409). Agora 'rejeitado' pode se candidatar de novo (a nova
 * submissão volta para 'em_analise' e limpa a revisão anterior).
 * 'aprovado' e 'suspenso' continuam bloqueados.
 */
export function canEditApplication(
  status: "em_analise" | "aprovado" | "rejeitado" | "suspenso" | null | undefined,
): boolean {
  return !status || status === "em_analise" || status === "rejeitado";
}

export const getMyApplication = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await supabaseAdmin
      .from("teacher_applications")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }
    return { application: (data as TeacherApplication | null) ?? null };
  });

export const upsertMyApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => applicationInput.parse(d))
  .handler(async ({ context, data }) => {
    // Bloqueia alterações se já estiver aprovado / suspenso. Rejeitado pode
    // se candidatar novamente (ver canEditApplication).
    const { data: existing } = await supabaseAdmin
      .from("teacher_applications")
      .select("status")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (
      existing &&
      !canEditApplication(existing.status as "em_analise" | "aprovado" | "rejeitado" | "suspenso")
    ) {
      throw new Response("Sua candidatura já foi avaliada e não pode ser editada.", {
        status: 409,
      });
    }
    const isNew = !existing;
    const isReapply = existing?.status === "rejeitado";
    const payload = {
      user_id: context.userId,
      full_name: data.full_name,
      specialty: data.specialty,
      experience_years: data.experience_years,
      experience_summary: data.experience_summary,
      education: data.education,
      resume_url: data.resume_url ?? null,
      video_url: data.video_url ?? null,
      links: data.links ?? {},
      birth_date: data.birth_date,
      sex: data.sex,
      phone: data.phone,
      bank_info: data.bank_info,
      status: "em_analise" as const,
      // Nova candidatura após reprovação: limpa a revisão anterior para a
      // equipe analisar do zero (antes, o motivo da reprovação antiga
      // ficava grudado na nova candidatura).
      ...(isReapply ? { review_notes: null, reviewed_by: null, reviewed_at: null } : {}),
    };
    const { data: row, error } = await supabaseAdmin
      .from("teacher_applications")
      .upsert(payload, { onConflict: "user_id" })
      .select("*")
      .single();
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }

    // Notificar super_admins e admins sobre nova solicitação (ou atualização)
    try {
      const { data: admins } = await supabaseAdmin
        .from("user_roles")
        .select("user_id")
        .in("role", ["super_admin", "admin"]);
      const uniqueIds = Array.from(new Set((admins ?? []).map((r) => r.user_id)));
      if (uniqueIds.length > 0) {
        const title = isNew
          ? "Nova solicitação de professor"
          : "Solicitação de professor atualizada";
        const body = `${data.full_name} se candidatou para lecionar ${data.specialty}.`;
        const notifications = uniqueIds.map((uid) => ({
          user_id: uid,
          type: "teacher_application" as const,
          title,
          body,
          icon: "🎓",
          cta_label: "Revisar candidatura",
          cta_to: "/super-admin/solicitacoes-professores",
          priority: "high" as const,
          metadata: {
            application_id: row.id,
            applicant_user_id: context.userId,
            specialty: data.specialty,
            is_new: isNew,
          } as any,
        }));
        const { error: notifError } = await supabaseAdmin
          .from("notifications")
          .insert(notifications);
        if (notifError) console.error("[teacher-application] notify admins failed", notifError);
      }
    } catch (e) {
      console.error("[teacher-application] notify admins exception", e);
    }

    return { application: row as TeacherApplication };
  });

export const createUploadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        kind: FILE_KIND,
        filename: z
          .string()
          .min(1)
          .max(160)
          .regex(/^[\w.\-]+$/),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const path = `${context.userId}/${data.kind}-${Date.now()}-${data.filename}`;
    const { data: signed, error } = await supabaseAdmin.storage
      .from("teacher-applications")
      .createSignedUploadUrl(path);
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }
    return { path, token: signed.token, signedUrl: signed.signedUrl };
  });

export type TeacherApplicationFile = {
  id: string;
  application_id: string;
  user_id: string;
  kind: "resume" | "video" | "id_front" | "id_back";
  path: string;
  filename: string;
  created_at: string;
};

export const recordApplicationFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        kind: FILE_KIND,
        path: z.string().min(1).max(500),
        filename: z.string().min(1).max(200),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    if (!data.path.startsWith(`${context.userId}/`)) {
      throw new Response("Forbidden", { status: 403 });
    }
    const { data: app, error: appErr } = await supabaseAdmin
      .from("teacher_applications")
      .select("id, status")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (appErr) {
      console.error("[server-fn] db error", appErr);
      throw new Response("Operação falhou.", { status: 500 });
    }
    if (!app) throw new Response("Candidatura não encontrada.", { status: 404 });
    if (!canEditApplication(app.status as "em_analise" | "aprovado" | "rejeitado" | "suspenso")) {
      throw new Response("Candidatura não pode receber novos arquivos.", { status: 409 });
    }
    const { error } = await supabaseAdmin.from("teacher_application_files").insert({
      application_id: app.id,
      user_id: context.userId,
      kind: data.kind,
      path: data.path,
      filename: data.filename,
    });
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou.", { status: 500 });
    }
    return { ok: true };
  });

export const listMyApplicationFiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await supabaseAdmin
      .from("teacher_application_files")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou.", { status: 500 });
    }
    return { files: (data ?? []) as TeacherApplicationFile[] };
  });

export const listApplicationFilesForSuperAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ application_id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await ensureSuperAdmin(context.userId, {
      resource: "teacher:files:list",
      metadata: { application_id: data.application_id },
    });
    const { data: rows, error } = await supabaseAdmin
      .from("teacher_application_files")
      .select("*")
      .eq("application_id", data.application_id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou.", { status: 500 });
    }
    return { files: (rows ?? []) as TeacherApplicationFile[] };
  });

export const getSignedFileUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ path: z.string().min(1).max(500) }).parse(d))
  .handler(async ({ context, data }) => {
    // Documentos sensíveis: somente o dono ou o Super Admin podem acessar.
    const isOwner = data.path.startsWith(`${context.userId}/`);
    if (!isOwner) {
      await ensureSuperAdmin(context.userId, {
        resource: "teacher:files:read",
        metadata: { path: data.path },
      });
    }
    const { data: signed, error } = await supabaseAdmin.storage
      .from("teacher-applications")
      .createSignedUrl(data.path, 60 * 10);
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }
    return { url: signed.signedUrl };
  });

// ============ ADMIN ============

export const listTeacherApplications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        status: STATUS.optional(),
        search: z.string().trim().max(120).optional(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    await ensureAdmin(context.userId, { resource: "teacher:applications:list" });
    const canSeeSensitive = await isSuperAdmin(context.userId);
    let query = supabaseAdmin
      .from("teacher_applications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (data.status) query = query.eq("status", data.status);
    if (data.search) query = query.ilike("full_name", `%${data.search}%`);
    const { data: rows, error } = await query;
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }

    // Anexar e-mail
    const ids = (rows ?? []).map((r) => r.user_id);
    const emails = new Map<string, string | null>();
    if (ids.length) {
      const { data: users } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      users?.users.forEach((u) => emails.set(u.id, u.email ?? null));
    }
    return {
      applications: (rows ?? []).map((r) => {
        const row = r as TeacherApplication;
        return {
          ...row,
          // Dados bancários e documentos sensíveis: somente Super Admin.
          bank_info: canSeeSensitive ? row.bank_info : {},
          resume_url: canSeeSensitive ? row.resume_url : null,
          video_url: canSeeSensitive ? row.video_url : null,
          links: canSeeSensitive ? row.links : {},
          email: emails.get(row.user_id) ?? null,
        };
      }),
    };
  });

export const reviewTeacherApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        application_id: z.string().uuid(),
        status: STATUS,
        review_notes: z.string().trim().max(2000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureSuperAdmin(context.userId, {
      resource: "teacher:applications:review",
      metadata: { status: data.status },
    });
    const { data: row, error } = await supabaseAdmin
      .from("teacher_applications")
      .update({
        status: data.status,
        review_notes: data.review_notes ?? null,
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.application_id)
      .select("*")
      .single();
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }

    // Side-effects: notificação in-app + e-mail ao candidato.
    // O DB trigger `sync_teacher_role` cuida de conceder/remover a role `teacher`.
    try {
      const applicant = row as TeacherApplication;
      const isApproved = data.status === "aprovado";
      const isRejected = data.status === "rejeitado";

      if (isApproved || isRejected) {
        // E-mail do candidato
        const { data: userInfo } = await supabaseAdmin.auth.admin.getUserById(applicant.user_id);
        const email = userInfo?.user?.email ?? null;
        const firstName = (applicant.full_name || "").split(" ")[0] || "Professor(a)";

        // Notificação in-app
        const notif = isApproved
          ? {
              type: "teacher_approved",
              title: "Sua candidatura foi aprovada! 🎉",
              body: "Parabéns! Agora você tem acesso ao Painel do Professor.",
              icon: "🎓",
              cta_label: "Acessar painel",
              cta_to: "/dashboard-professor",
              priority: "high" as const,
            }
          : {
              type: "teacher_rejected",
              title: "Atualização sobre sua candidatura",
              body: data.review_notes
                ? `Sua candidatura não foi aprovada. Observações: ${data.review_notes}`
                : "Sua candidatura não foi aprovada neste momento.",
              icon: "📩",
              cta_label: "Ver detalhes",
              cta_to: "/aplicar-professor",
              priority: "high" as const,
            };

        await supabaseAdmin.from("notifications").insert({
          user_id: applicant.user_id,
          ...notif,
          metadata: { application_id: applicant.id } as any,
        });

        // E-mail (best-effort: requer infra de e-mails configurada)
        if (email) {
          try {
            const subject = isApproved
              ? "Sua candidatura foi aprovada - PROVAZ"
              : "Atualização sobre sua candidatura - PROVAZ";
            const html = isApproved
              ? `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0F172A">
                  <h1 style="color:#10B981;margin:0 0 12px">Parabéns, ${firstName}! 🎉</h1>
                  <p>Sua candidatura para professor(a) na <strong>PROVAZ</strong> foi <strong>aprovada</strong>.</p>
                  <p>Já liberamos seu acesso ao <strong>Painel do Professor</strong>. Faça login e comece a criar suas turmas e aulas.</p>
                  <p style="margin:24px 0">
                    <a href="https://studyspark-enem.lovable.app/dashboard-professor" style="background:#10B981;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Acessar Painel do Professor</a>
                  </p>
                  <p style="color:#64748B;font-size:13px">Seja muito bem-vindo(a) ao time! 🚀</p>
                </div>`
              : `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0F172A">
                  <h1 style="margin:0 0 12px">Olá, ${firstName}</h1>
                  <p>Agradecemos o seu interesse em fazer parte da <strong>PROVAZ</strong>.</p>
                  <p>Após análise, sua candidatura <strong>não foi aprovada</strong> neste momento.</p>
                  ${data.review_notes ? `<p><strong>Observações da equipe:</strong><br/>${data.review_notes}</p>` : ""}
                  <p>Você poderá se candidatar novamente no futuro. Desejamos sucesso na sua jornada!</p>
                </div>`;

            await fetch("https://api.lovable.dev/email/send", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${process.env.LOVABLE_API_KEY ?? ""}`,
              },
              body: JSON.stringify({
                to: email,
                subject,
                html,
              }),
            }).catch((e) => console.warn("[teacher-review] email send failed", e));
          } catch (mailErr) {
            console.warn("[teacher-review] email send exception", mailErr);
          }
        }
      }
    } catch (e) {
      console.error("[teacher-review] side-effects exception", e);
    }

    return { application: row as TeacherApplication };
  });

// Solicita correção ao candidato: mantém status em_analise, registra notas
// da revisão e dispara notificação + e-mail pedindo ajustes.
export const requestApplicationCorrection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        application_id: z.string().uuid(),
        review_notes: z.string().trim().min(5).max(2000),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    await ensureSuperAdmin(context.userId, {
      resource: "teacher:applications:request_correction",
    });
    const { data: row, error } = await supabaseAdmin
      .from("teacher_applications")
      .update({
        status: "em_analise",
        review_notes: data.review_notes,
        reviewed_by: context.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.application_id)
      .select("*")
      .single();
    if (error) {
      console.error("[server-fn] db error", error);
      throw new Response("Operação falhou. Tente novamente.", { status: 500 });
    }

    try {
      const applicant = row as TeacherApplication;
      const { data: userInfo } = await supabaseAdmin.auth.admin.getUserById(applicant.user_id);
      const email = userInfo?.user?.email ?? null;
      const firstName = (applicant.full_name || "").split(" ")[0] || "Professor(a)";

      await supabaseAdmin.from("notifications").insert({
        user_id: applicant.user_id,
        type: "teacher_correction_requested",
        title: "Correção solicitada na sua candidatura",
        body: `A equipe pediu ajustes: ${data.review_notes}`,
        icon: "✏️",
        cta_label: "Revisar candidatura",
        cta_to: "/aplicar-professor",
        priority: "high" as const,
        metadata: { application_id: applicant.id } as any,
      });

      if (email) {
        const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0F172A">
            <h1 style="margin:0 0 12px">Olá, ${firstName}</h1>
            <p>Estamos analisando sua candidatura para professor(a) na <strong>PROVAZ</strong> e precisamos de alguns ajustes antes de finalizar.</p>
            <p><strong>O que ajustar:</strong><br/>${data.review_notes}</p>
            <p style="margin:24px 0">
              <a href="https://studyspark-enem.lovable.app/aplicar-professor" style="background:#3B82F6;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Atualizar candidatura</a>
            </p>
          </div>`;
        await fetch("https://api.lovable.dev/email/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.LOVABLE_API_KEY ?? ""}`,
          },
          body: JSON.stringify({
            to: email,
            subject: "Correção solicitada na sua candidatura - PROVAZ",
            html,
          }),
        }).catch((e) => console.warn("[teacher-correction] email send failed", e));
      }
    } catch (e) {
      console.error("[teacher-correction] side-effects exception", e);
    }

    return { application: row as TeacherApplication };
  });
