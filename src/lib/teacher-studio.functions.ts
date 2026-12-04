// Estúdio do professor: upload de vídeo + materiais (PDF/links) por aula.
// Todas as operações verificam ownership da aula/curso.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";

const BUCKET = "course-materials";
const MAX_VIDEO_MB = 500;
const MAX_MATERIAL_MB = 100;

function sanitizeFilename(name: string): string {
  const dot = name.lastIndexOf(".");
  const ext =
    dot >= 0
      ? name
          .slice(dot)
          .toLowerCase()
          .replace(/[^a-z0-9.]/g, "")
      : "";
  const base =
    (dot >= 0 ? name.slice(0, dot) : name)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "file";
  return `${base}${ext}`;
}

async function loadLessonForOwner(lessonId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: lesson, error } = await supabaseAdmin
    .from("course_lessons")
    .select(
      "id, course_id, module_id, title, description, video_url, duration_seconds, is_published, is_preview",
    )
    .eq("id", lessonId)
    .maybeSingle();
  if (error) throw new Response(error.message, { status: 500 });
  if (!lesson) throw new Response("Aula não encontrada", { status: 404 });
  const { data: course } = await supabaseAdmin
    .from("courses")
    .select("id, title, teacher_id")
    .eq("id", lesson.course_id)
    .maybeSingle();
  if (!course) throw new Response("Curso não encontrado", { status: 404 });
  if (course.teacher_id !== userId) {
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const isAdmin = (roles ?? []).some((r) => ["admin", "super_admin"].includes(r.role as string));
    if (!isAdmin) throw new Response("Sem permissão", { status: 403 });
  }
  return { lesson, course };
}

// ---------------- GET LESSON ----------------

export const getMyLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ lessonId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { lesson, course } = await loadLessonForOwner(data.lessonId, context.userId);
    return { lesson, course };
  });

// ---------------- SIGNED UPLOAD URL ----------------

export const createLessonUploadUrl = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        lessonId: z.string().uuid(),
        filename: z.string().min(1).max(180),
        kind: z.enum(["video", "material"]),
        contentType: z.string().min(1).max(120),
        sizeBytes: z.number().int().positive(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { lesson, course } = await loadLessonForOwner(data.lessonId, context.userId);
    const maxMb = data.kind === "video" ? MAX_VIDEO_MB : MAX_MATERIAL_MB;
    if (data.sizeBytes > maxMb * 1024 * 1024) {
      throw new Response(`Arquivo excede o limite de ${maxMb}MB`, { status: 413 });
    }
    if (data.kind === "video" && !/^(video|application\/(x-|)mpegurl)/i.test(data.contentType)) {
      throw new Response("Tipo de arquivo inválido para vídeo", { status: 400 });
    }
    if (
      data.kind === "material" &&
      !/^(application\/pdf|image\/|application\/zip|application\/msword|application\/vnd\.)/i.test(
        data.contentType,
      )
    ) {
      throw new Response("Tipo de arquivo não suportado", { status: 400 });
    }

    const subdir = data.kind === "video" ? "videos" : "materials";
    const path = `${context.userId}/${course.id}/${lesson.id}/${subdir}/${Date.now()}-${sanitizeFilename(data.filename)}`;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUploadUrl(path);
    if (error || !signed)
      throw new Response(error?.message ?? "Falha ao gerar URL", { status: 500 });
    return { path, token: signed.token, signedUrl: signed.signedUrl, bucket: BUCKET };
  });

// ---------------- ATTACH VIDEO ----------------

export const attachLessonVideo = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        lessonId: z.string().uuid(),
        path: z.string().min(1).max(500),
        durationSeconds: z
          .number()
          .int()
          .min(0)
          .max(60 * 60 * 24)
          .optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    // O caminho precisa ser o do upload desta aula (createLessonUploadUrl
    // gera "<userId>/<courseId>/<lessonId>/videos/..."). Sem isso, um
    // professor poderia anexar o vídeo de outra aula — ou de outro
    // professor — como se fosse seu.
    const { lesson, course } = await loadLessonForOwner(data.lessonId, context.userId);
    const expectedPrefix = `${context.userId}/${course.id}/${lesson.id}/videos/`;
    if (!data.path.startsWith(expectedPrefix) || data.path.includes("..")) {
      throw new Response("Arquivo de vídeo inválido para esta aula.", { status: 400 });
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: { video_url: string; duration_seconds?: number } = { video_url: data.path };
    if (typeof data.durationSeconds === "number") patch.duration_seconds = data.durationSeconds;
    const { error } = await supabaseAdmin
      .from("course_lessons")
      .update(patch)
      .eq("id", data.lessonId);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const removeLessonVideo = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ lessonId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { lesson } = await loadLessonForOwner(data.lessonId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (lesson.video_url && !/^https?:\/\//.test(lesson.video_url)) {
      await supabaseAdmin.storage.from(BUCKET).remove([lesson.video_url]);
    }
    const { error } = await supabaseAdmin
      .from("course_lessons")
      .update({ video_url: null, duration_seconds: 0 })
      .eq("id", data.lessonId);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ---------------- MATERIALS ----------------

export const listLessonMaterials = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ lessonId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await loadLessonForOwner(data.lessonId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("course_materials")
      .select("*")
      .eq("lesson_id", data.lessonId)
      .order("order_index", { ascending: true });
    if (error) throw new Response(error.message, { status: 500 });
    return { materials: rows ?? [] };
  });

export const addLessonMaterial = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z
      .object({
        lessonId: z.string().uuid(),
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().max(2000).optional().nullable(),
        kind: z.enum(["pdf", "slide", "exercise", "link", "extra"]).default("pdf"),
        path: z.string().max(500).optional().nullable(),
        externalUrl: z.string().url().max(500).optional().nullable(),
        mimeType: z.string().max(120).optional().nullable(),
        sizeBytes: z.number().int().nonnegative().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    if (!data.path && !data.externalUrl) {
      throw new Response("Envie um arquivo ou informe um link", { status: 400 });
    }
    const { lesson } = await loadLessonForOwner(data.lessonId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin
      .from("course_materials")
      .select("id", { count: "exact", head: true })
      .eq("lesson_id", data.lessonId);
    const { data: row, error } = await supabaseAdmin
      .from("course_materials")
      .insert({
        course_id: lesson.course_id,
        module_id: lesson.module_id,
        lesson_id: lesson.id,
        title: data.title,
        description: data.description ?? null,
        kind: data.kind,
        file_url: data.path ?? null,
        external_url: data.externalUrl ?? null,
        mime_type: data.mimeType ?? null,
        file_size_bytes: data.sizeBytes ?? null,
        order_index: count ?? 0,
        is_published: true,
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { material: row };
  });

export const deleteLessonMaterial = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ materialId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: mat } = await supabaseAdmin
      .from("course_materials")
      .select("id, lesson_id, file_url")
      .eq("id", data.materialId)
      .maybeSingle();
    if (!mat || !mat.lesson_id) throw new Response("Material não encontrado", { status: 404 });
    await loadLessonForOwner(mat.lesson_id, context.userId);
    if (mat.file_url && !/^https?:\/\//.test(mat.file_url)) {
      await supabaseAdmin.storage.from(BUCKET).remove([mat.file_url]);
    }
    const { error } = await supabaseAdmin
      .from("course_materials")
      .delete()
      .eq("id", data.materialId);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ---------------- SIGNED DOWNLOAD URL ----------------

export const getLessonAssetUrl = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({ lessonId: z.string().uuid(), path: z.string().min(1).max(500) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const { lesson, course } = await loadLessonForOwner(data.lessonId, context.userId);
    if (/^https?:\/\//.test(data.path)) return { url: data.path };
    const prefix = `${course.teacher_id}/${course.id}/${lesson.id}/`;
    if (!data.path.startsWith(prefix) || data.path.includes("..")) {
      throw new Response("Arquivo não pertence a esta aula.", { status: 403 });
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrl(data.path, 60 * 60);
    if (error || !signed)
      throw new Response(error?.message ?? "Falha ao assinar URL", { status: 500 });
    return { url: signed.signedUrl };
  });
