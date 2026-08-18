// Etapa 14 — Configurações do professor.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type TeacherSettings = {
  user_id: string;
  slug: string;
  display_name: string;
  headline: string | null;
  bio: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  specialties: string[];
  social_instagram: string | null;
  social_youtube: string | null;
  social_linkedin: string | null;
  preferences: {
    language?: string;
    theme?: "light" | "dark" | "system";
    notify_email?: boolean;
    notify_push?: boolean;
    notify_new_student?: boolean;
    notify_new_essay?: boolean;
    notify_payout?: boolean;
  };
  payout: {
    method?: "pix" | "bank";
    pix_key?: string;
    bank_name?: string;
    agency?: string;
    account?: string;
    holder_name?: string;
    holder_document?: string;
  };
};

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60) || `prof-${Math.random().toString(36).slice(2, 8)}`;
}

export const getMyTeacherSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TeacherSettings> => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("teacher_profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;

    // Dados bancários ficam em tabela separada, legível só pelo dono.
    const { data: payoutRow } = await supabase
      .from("teacher_payout_details")
      .select("payout")
      .eq("user_id", userId)
      .maybeSingle();
    const payout = (payoutRow?.payout ?? {}) as TeacherSettings["payout"];

    if (!data) {
      // Cria um perfil inicial mínimo se o professor ainda não tiver.
      const base = {
        user_id: userId,
        slug: slugify(`professor-${userId.slice(0, 8)}`),
        display_name: "Novo professor",
      };
      const { data: created, error: createErr } = await supabase
        .from("teacher_profiles")
        .insert(base)
        .select("*")
        .single();
      if (createErr) throw createErr;
      return { ...created, payout } as TeacherSettings;
    }
    return { ...data, payout } as TeacherSettings;
  });


const settingsSchema = z.object({
  display_name: z.string().trim().min(2).max(120),
  headline: z.string().trim().max(160).nullable().optional(),
  bio: z.string().trim().max(4000).nullable().optional(),
  avatar_url: z.string().url().nullable().optional().or(z.literal("").transform(() => null)),
  cover_url: z.string().url().nullable().optional().or(z.literal("").transform(() => null)),
  specialties: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  social_instagram: z.string().trim().max(80).nullable().optional(),
  social_youtube: z.string().trim().max(120).nullable().optional(),
  social_linkedin: z.string().trim().max(120).nullable().optional(),
  preferences: z.object({
    language: z.enum(["pt-BR", "en-US", "es-ES"]).optional(),
    theme: z.enum(["light", "dark", "system"]).optional(),
    notify_email: z.boolean().optional(),
    notify_push: z.boolean().optional(),
    notify_new_student: z.boolean().optional(),
    notify_new_essay: z.boolean().optional(),
    notify_payout: z.boolean().optional(),
  }).default({}),
  payout: z.object({
    method: z.enum(["pix", "bank"]).optional(),
    pix_key: z.string().trim().max(200).optional(),
    bank_name: z.string().trim().max(120).optional(),
    agency: z.string().trim().max(20).optional(),
    account: z.string().trim().max(30).optional(),
    holder_name: z.string().trim().max(160).optional(),
    holder_document: z.string().trim().max(20).optional(),
  }).default({}),
});

export const updateMyTeacherSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => settingsSchema.parse(d))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("teacher_profiles")
      .update({
        display_name: data.display_name,
        headline: data.headline ?? null,
        bio: data.bio ?? null,
        avatar_url: data.avatar_url ?? null,
        cover_url: data.cover_url ?? null,
        specialties: data.specialties,
        social_instagram: data.social_instagram ?? null,
        social_youtube: data.social_youtube ?? null,
        social_linkedin: data.social_linkedin ?? null,
        preferences: data.preferences,
      })
      .eq("user_id", userId);
    if (error) throw error;

    const { error: payoutErr } = await supabase
      .from("teacher_payout_details")
      .upsert({ user_id: userId, payout: data.payout }, { onConflict: "user_id" });
    if (payoutErr) throw payoutErr;

    return { ok: true };
  });
