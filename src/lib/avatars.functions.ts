import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const AvatarIdInput = z.object({ avatarId: z.string().min(1).max(64).regex(/^[a-z0-9-]+$/) });

export const getAvatarState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const [{ data: profile }, { data: progress }, { data: sub }, { data: favs }] = await Promise.all([
      supabase.from("profiles").select("selected_avatar").eq("id", userId).maybeSingle(),
      supabase.from("user_progress").select("level, streak_days").eq("user_id", userId).maybeSingle(),
      supabase.from("subscriptions").select("status, current_period_end").eq("user_id", userId).maybeSingle(),
      supabase.from("avatar_favorites").select("avatar_id").eq("user_id", userId),
    ]);

    // Posição no ranking semanal
    const since7 = new Date(Date.now() - 7 * 86400_000).toISOString();
    const { data: weeklyRows } = await supabase
      .from("xp_events")
      .select("user_id, xp")
      .gte("created_at", since7);
    const totals = new Map<string, number>();
    (weeklyRows ?? []).forEach((r: any) => totals.set(r.user_id, (totals.get(r.user_id) ?? 0) + r.xp));
    const sorted = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
    const idx = sorted.findIndex(([uid]) => uid === userId);
    const weeklyPosition = idx >= 0 ? idx + 1 : null;

    const isPremium =
      !!sub &&
      ["active", "trialing"].includes(sub.status as string) &&
      (!sub.current_period_end || new Date(sub.current_period_end).getTime() > Date.now());

    return {
      selectedAvatar: profile?.selected_avatar ?? "animais-01",
      level: progress?.level ?? 1,
      streak: progress?.streak_days ?? 0,
      weeklyPosition,
      isPremium,
      favorites: (favs ?? []).map((f: any) => f.avatar_id as string),
    };
  });

export const selectAvatar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => AvatarIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("profiles")
      .update({ selected_avatar: data.avatarId })
      .eq("id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleFavoriteAvatar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => AvatarIdInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase
      .from("avatar_favorites")
      .select("avatar_id")
      .eq("user_id", userId)
      .eq("avatar_id", data.avatarId)
      .maybeSingle();
    if (existing) {
      const { error } = await supabase
        .from("avatar_favorites")
        .delete()
        .eq("user_id", userId)
        .eq("avatar_id", data.avatarId);
      if (error) throw new Error(error.message);
      return { favorited: false };
    }
    const { error } = await supabase
      .from("avatar_favorites")
      .insert({ user_id: userId, avatar_id: data.avatarId });
    if (error) throw new Error(error.message);
    return { favorited: true };
  });
