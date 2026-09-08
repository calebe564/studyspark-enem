// Biblioteca de arquivos do professor.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";

const BUCKET = "course-materials";
const MAX_MB = 200;

function sanitizeFilename(name: string): string {
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot).toLowerCase().replace(/[^a-z0-9.]/g, "") : "";
  const base = (dot >= 0 ? name.slice(0, dot) : name)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "file";
  return `${base}${ext}`;
}

export const listMyFiles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      folder: z.string().trim().max(80).optional(),
      search: z.string().trim().max(120).optional(),
    }).parse(d ?? {}),
  )
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    let q = supabase.from("teacher_files").select("*").eq("teacher_id", userId);
    if (data.folder && data.folder !== "todos") q = q.eq("folder", data.folder);
    if (data.search) q = q.ilike("title", `%${data.search}%`);
    const { data: rows, error } = await q.order("created_at", { ascending: false });
    if (error) throw new Response(error.message, { status: 500 });

    // Contagem de pastas sempre a partir do acervo completo (não do resultado filtrado),
    // para que a barra lateral continue mostrando todas as pastas.
    const { data: allRows, error: allError } = await supabase
      .from("teacher_files")
      .select("folder")
      .eq("teacher_id", userId);
    if (allError) throw new Response(allError.message, { status: 500 });

    const folders: Record<string, number> = {};
    for (const r of allRows ?? []) folders[r.folder] = (folders[r.folder] ?? 0) + 1;
    return { files: rows ?? [], folders };
  });

export const createFileUploadUrl = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({
      filename: z.string().min(1).max(180),
      contentType: z.string().min(1).max(120),
      sizeBytes: z.number().int().positive(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    if (data.sizeBytes > MAX_MB * 1024 * 1024) {
      throw new Response(`Arquivo excede o limite de ${MAX_MB}MB`, { status: 413 });
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `${context.userId}/library/${Date.now()}-${sanitizeFilename(data.filename)}`;
    const { data: signed, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUploadUrl(path);
    if (error || !signed) throw new Response(error?.message ?? "Falha", { status: 500 });
    return { path, token: signed.token, signedUrl: signed.signedUrl, bucket: BUCKET };
  });

export const createFile = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({
      title: z.string().trim().min(1).max(160),
      description: z.string().trim().max(2000).optional().nullable(),
      folder: z.string().trim().min(1).max(80).default("geral"),
      kind: z.enum(["pdf", "slide", "image", "video", "link", "file"]).default("file"),
      path: z.string().max(500).optional().nullable(),
      externalUrl: z.string().url().max(500).optional().nullable(),
      mimeType: z.string().max(120).optional().nullable(),
      sizeBytes: z.number().int().nonnegative().optional().nullable(),
      tags: z.array(z.string().max(40)).max(20).optional(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    if (!data.path && !data.externalUrl) {
      throw new Response("Envie um arquivo ou informe um link", { status: 400 });
    }
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("teacher_files")
      .insert({
        teacher_id: userId,
        title: data.title,
        description: data.description ?? null,
        folder: data.folder,
        kind: data.kind,
        file_url: data.path ?? null,
        external_url: data.externalUrl ?? null,
        mime_type: data.mimeType ?? null,
        size_bytes: data.sizeBytes ?? null,
        tags: data.tags ?? [],
      })
      .select()
      .single();
    if (error) throw new Response(error.message, { status: 500 });
    return { file: row };
  });

export const updateFile = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) =>
    z.object({
      id: z.string().uuid(),
      title: z.string().trim().min(1).max(160).optional(),
      description: z.string().trim().max(2000).nullable().optional(),
      folder: z.string().trim().min(1).max(80).optional(),
      tags: z.array(z.string().max(40)).max(20).optional(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const patch: {
      title?: string; description?: string | null; folder?: string; tags?: string[];
    } = {};
    if (data.title !== undefined) patch.title = data.title;
    if (data.description !== undefined) patch.description = data.description;
    if (data.folder !== undefined) patch.folder = data.folder;
    if (data.tags !== undefined) patch.tags = data.tags;
    const { error } = await context.supabase
      .from("teacher_files").update(patch).eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const deleteFile = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { data: row } = await context.supabase
      .from("teacher_files").select("id, file_url, teacher_id").eq("id", data.id).maybeSingle();
    if (!row) throw new Response("Arquivo não encontrado", { status: 404 });
    if (row.file_url && !/^https?:\/\//.test(row.file_url)) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.storage.from(BUCKET).remove([row.file_url]);
    }
    const { error } = await context.supabase.from("teacher_files").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

export const getFileSignedUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { data: row } = await context.supabase
      .from("teacher_files").select("file_url, external_url").eq("id", data.id).maybeSingle();
    if (!row) throw new Response("Arquivo não encontrado", { status: 404 });
    if (row.external_url) return { url: row.external_url };
    if (!row.file_url) throw new Response("Sem arquivo", { status: 404 });
    if (/^https?:\/\//.test(row.file_url)) return { url: row.file_url };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from(BUCKET).createSignedUrl(row.file_url, 60 * 60);
    if (error || !signed) throw new Response(error?.message ?? "Falha", { status: 500 });
    return { url: signed.signedUrl };
  });
