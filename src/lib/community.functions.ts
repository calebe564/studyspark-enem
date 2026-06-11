// Comunidade — Grupos + Fórum (Reddit-like) + Moderação por IA
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-3-flash-preview";

// ---------------- Types ----------------

export type CommunityGroup = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string;
  cover_emoji: string | null;
  color: string | null;
  owner_id: string;
  is_official: boolean;
  is_private: boolean;
  member_count: number;
  post_count: number;
  created_at: string;
};

export type CommunityPost = {
  id: string;
  group_id: string | null;
  author_id: string;
  title: string;
  body: string | null;
  kind: "discussion" | "question" | "resource" | "achievement";
  tags: string[];
  score: number;
  comment_count: number;
  is_pinned: boolean;
  is_locked: boolean;
  moderation_status: "approved" | "flagged" | "blocked";
  created_at: string;
  author?: { id: string; display_name: string | null; avatar_url: string | null } | null;
  group?: { id: string; slug: string; name: string; cover_emoji: string | null } | null;
  user_vote?: number;
  saved?: boolean;
};

export type CommunityComment = {
  id: string;
  post_id: string;
  author_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  author?: { id: string; display_name: string | null; avatar_url: string | null } | null;
};

// ---------------- AI Moderation ----------------

type ModerationResult = {
  status: "approved" | "flagged" | "blocked";
  reason: string;
  toxicity: number;
  spam: number;
};

async function moderateWithAI(text: string): Promise<ModerationResult> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    // Sem IA disponível → libera (degraded mode)
    return { status: "approved", reason: "ai-unavailable", toxicity: 0, spam: 0 };
  }
  try {
    const resp = await fetch(AI_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: "system",
            content:
              "Você é o moderador da comunidade Norta Academy (estudantes ENEM/vestibular, em português). " +
              "Avalie conteúdo enviado por alunos. Bloqueie: spam comercial, links suspeitos, ofensas pesadas, conteúdo sexual, " +
              "ameaças, conteúdo ilegal. Sinalize (flag) conteúdo duvidoso. Aprove o resto, mesmo crítico ou irônico, " +
              "desde que não seja ataque pessoal. Seja tolerante com gírias estudantis.",
          },
          { role: "user", content: text.slice(0, 4000) },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "moderate",
              description: "Classifica o conteúdo",
              parameters: {
                type: "object",
                required: ["status", "reason", "toxicity", "spam"],
                properties: {
                  status: { type: "string", enum: ["approved", "flagged", "blocked"] },
                  reason: { type: "string", description: "Motivo curto em PT-BR" },
                  toxicity: { type: "number", description: "0 a 1" },
                  spam: { type: "number", description: "0 a 1" },
                },
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "moderate" } },
      }),
    });
    if (!resp.ok) {
      console.warn("[community] moderation ai", resp.status);
      return { status: "approved", reason: "ai-error", toxicity: 0, spam: 0 };
    }
    const json = await resp.json();
    const raw = json?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return {
      status: (parsed?.status as ModerationResult["status"]) ?? "approved",
      reason: String(parsed?.reason ?? ""),
      toxicity: Number(parsed?.toxicity ?? 0),
      spam: Number(parsed?.spam ?? 0),
    };
  } catch (e) {
    console.warn("[community] moderation fail", e);
    return { status: "approved", reason: "ai-exception", toxicity: 0, spam: 0 };
  }
}

// ---------------- GROUPS ----------------

export const listGroups = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        category: z.string().optional(),
        search: z.string().max(80).optional(),
        joinedOnly: z.boolean().optional(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    let q = supabase
      .from("community_groups")
      .select("*")
      .order("is_official", { ascending: false })
      .order("member_count", { ascending: false })
      .limit(100);
    if (data.category) q = q.eq("category", data.category);
    if (data.search) q = q.ilike("name", `%${data.search}%`);
    const { data: groups, error } = await q;
    if (error) throw new Error("Falha ao carregar grupos.");

    const { data: mine } = await supabase
      .from("community_group_members")
      .select("group_id")
      .eq("user_id", userId);
    const joinedSet = new Set((mine ?? []).map((m) => m.group_id));

    const list = (groups ?? []).map((g) => ({ ...g, joined: joinedSet.has(g.id) }));
    return { groups: data.joinedOnly ? list.filter((g) => g.joined) : list };
  });

export const getGroupBySlug = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: group, error } = await supabase
      .from("community_groups")
      .select("*")
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) throw new Error("Falha ao carregar grupo.");
    if (!group) throw new Error("Grupo não encontrado.");
    const { data: member } = await supabase
      .from("community_group_members")
      .select("role")
      .eq("group_id", group.id)
      .eq("user_id", userId)
      .maybeSingle();
    return { group, membership: member ?? null };
  });

export const createGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        name: z.string().trim().min(3).max(60),
        description: z.string().trim().max(400).optional(),
        category: z.enum(["geral", "materia", "curso", "faculdade"]),
        cover_emoji: z.string().max(8).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const mod = await moderateWithAI(`${data.name}\n${data.description ?? ""}`);
    if (mod.status === "blocked") {
      throw new Error(`Conteúdo bloqueado pela moderação: ${mod.reason}`);
    }
    const baseSlug = data.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 50);
    const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
    const { data: row, error } = await supabase
      .from("community_groups")
      .insert({
        name: data.name,
        description: data.description ?? null,
        category: data.category,
        cover_emoji: data.cover_emoji ?? "📚",
        slug,
        owner_id: userId,
      })
      .select("*")
      .single();
    if (error) {
      console.error("[community] createGroup", error);
      throw new Error("Não foi possível criar o grupo.");
    }
    return row;
  });

export const joinGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ group_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("community_group_members")
      .insert({ group_id: data.group_id, user_id: userId, role: "member" });
    if (error && !error.message.includes("duplicate")) {
      throw new Error("Não foi possível entrar no grupo.");
    }
    return { ok: true };
  });

export const leaveGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ group_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("community_group_members")
      .delete()
      .eq("group_id", data.group_id)
      .eq("user_id", userId);
    if (error) throw new Error("Não foi possível sair do grupo.");
    return { ok: true };
  });

// ---------------- POSTS ----------------

async function attachPostMeta(
  supabase: import("@supabase/supabase-js").SupabaseClient,
  userId: string,
  posts: Array<Record<string, unknown>>,
): Promise<CommunityPost[]> {
  if (posts.length === 0) return [];
  const authorIds = Array.from(new Set(posts.map((p) => p.author_id as string)));
  const groupIds = Array.from(
    new Set(posts.map((p) => p.group_id as string | null).filter((x): x is string => !!x)),
  );
  const postIds = posts.map((p) => p.id as string);

  const [{ data: profiles }, { data: groups }, { data: votes }, { data: saves }] = await Promise.all([
    supabase.from("profiles").select("id, display_name, avatar_url").in("id", authorIds),
    groupIds.length
      ? supabase.from("community_groups").select("id, slug, name, cover_emoji").in("id", groupIds)
      : Promise.resolve({ data: [] as Array<{ id: string; slug: string; name: string; cover_emoji: string | null }> }),
    supabase.from("community_post_votes").select("post_id, value").eq("user_id", userId).in("post_id", postIds),
    supabase.from("community_post_saves").select("post_id").eq("user_id", userId).in("post_id", postIds),
  ]);

  const pMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const gMap = new Map((groups ?? []).map((g) => [g.id, g]));
  const vMap = new Map((votes ?? []).map((v) => [v.post_id, v.value]));
  const sSet = new Set((saves ?? []).map((s) => s.post_id));

  return posts.map((p) => ({
    ...(p as unknown as CommunityPost),
    author: pMap.get(p.author_id as string) ?? null,
    group: p.group_id ? gMap.get(p.group_id as string) ?? null : null,
    user_vote: vMap.get(p.id as string) ?? 0,
    saved: sSet.has(p.id as string),
  }));
}

export const listPosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        scope: z.enum(["feed", "group", "saved", "mine"]).default("feed"),
        group_id: z.string().uuid().optional(),
        sort: z.enum(["new", "top"]).default("new"),
        limit: z.number().int().min(1).max(50).default(20),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    if (data.scope === "saved") {
      const { data: saves } = await supabase
        .from("community_post_saves")
        .select("post_id, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(data.limit);
      const ids = (saves ?? []).map((s) => s.post_id);
      if (ids.length === 0) return { posts: [] as CommunityPost[] };
      const { data: posts } = await supabase.from("community_posts").select("*").in("id", ids);
      const enriched = await attachPostMeta(supabase, userId, posts ?? []);
      // keep saved order
      const order = new Map(ids.map((id, i) => [id, i]));
      enriched.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
      return { posts: enriched };
    }

    let q = supabase.from("community_posts").select("*").limit(data.limit);
    if (data.scope === "group") {
      if (!data.group_id) throw new Error("group_id obrigatório.");
      q = q.eq("group_id", data.group_id);
    }
    if (data.scope === "mine") q = q.eq("author_id", userId);
    if (data.sort === "top") q = q.order("score", { ascending: false }).order("created_at", { ascending: false });
    else q = q.order("is_pinned", { ascending: false }).order("created_at", { ascending: false });

    const { data: posts, error } = await q;
    if (error) {
      console.error("[community] listPosts", error);
      throw new Error("Falha ao carregar posts.");
    }
    return { posts: await attachPostMeta(supabase, userId, posts ?? []) };
  });

export const getPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: post, error } = await supabase
      .from("community_posts")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !post) throw new Error("Post não encontrado.");
    const [enriched] = await attachPostMeta(supabase, userId, [post]);
    return { post: enriched };
  });

export const createPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        group_id: z.string().uuid().nullable().optional(),
        title: z.string().trim().min(3).max(160),
        body: z.string().trim().max(8000).optional(),
        kind: z.enum(["discussion", "question", "resource", "achievement"]).default("discussion"),
        tags: z.array(z.string().trim().min(1).max(30)).max(6).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const mod = await moderateWithAI(`${data.title}\n\n${data.body ?? ""}`);
    if (mod.status === "blocked") {
      throw new Error(`Post bloqueado pela moderação: ${mod.reason}`);
    }
    const { data: row, error } = await supabase
      .from("community_posts")
      .insert({
        group_id: data.group_id ?? null,
        author_id: userId,
        title: data.title,
        body: data.body ?? null,
        kind: data.kind,
        tags: data.tags ?? [],
        moderation_status: mod.status,
        moderation_reason: mod.status === "approved" ? null : mod.reason,
      })
      .select("*")
      .single();
    if (error) {
      console.error("[community] createPost", error);
      throw new Error("Não foi possível publicar.");
    }
    // +XP for posting (silent fail)
    {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("xp_events").insert({ user_id: userId, source: "community_post", xp: 10 });
    }
    return { post: row, moderation: mod };
  });

export const deletePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("community_posts").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível apagar o post.");
    return { ok: true };
  });

// ---------------- VOTES ----------------

export const votePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ post_id: z.string().uuid(), value: z.union([z.literal(-1), z.literal(0), z.literal(1)]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.value === 0) {
      const { error } = await supabase
        .from("community_post_votes")
        .delete()
        .eq("post_id", data.post_id)
        .eq("user_id", userId);
      if (error) throw new Error("Falha ao remover voto.");
    } else {
      const { error } = await supabase
        .from("community_post_votes")
        .upsert(
          { post_id: data.post_id, user_id: userId, value: data.value },
          { onConflict: "post_id,user_id" },
        );
      if (error) throw new Error("Falha ao votar.");
    }
    return { ok: true };
  });

export const toggleSavePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ post_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase
      .from("community_post_saves")
      .select("id")
      .eq("post_id", data.post_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (existing) {
      await supabase.from("community_post_saves").delete().eq("id", existing.id);
      return { saved: false };
    }
    await supabase.from("community_post_saves").insert({ post_id: data.post_id, user_id: userId });
    return { saved: true };
  });

// ---------------- COMMENTS ----------------

export const listComments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ post_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: comments, error } = await supabase
      .from("community_comments")
      .select("*")
      .eq("post_id", data.post_id)
      .order("created_at", { ascending: true })
      .limit(500);
    if (error) throw new Error("Falha ao carregar comentários.");
    const authorIds = Array.from(new Set((comments ?? []).map((c) => c.author_id)));
    const { data: profiles } = authorIds.length
      ? await supabase.from("profiles").select("id, display_name, avatar_url").in("id", authorIds)
      : { data: [] as Array<{ id: string; display_name: string | null; avatar_url: string | null }> };
    const pMap = new Map((profiles ?? []).map((p) => [p.id, p]));
    return {
      comments: (comments ?? []).map((c) => ({ ...c, author: pMap.get(c.author_id) ?? null })) as CommunityComment[],
    };
  });

export const createComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        post_id: z.string().uuid(),
        parent_id: z.string().uuid().nullable().optional(),
        body: z.string().trim().min(1).max(4000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const mod = await moderateWithAI(data.body);
    if (mod.status === "blocked") {
      throw new Error(`Comentário bloqueado: ${mod.reason}`);
    }
    const { data: row, error } = await supabase
      .from("community_comments")
      .insert({
        post_id: data.post_id,
        parent_id: data.parent_id ?? null,
        author_id: userId,
        body: data.body,
        moderation_status: mod.status,
        moderation_reason: mod.status === "approved" ? null : mod.reason,
      })
      .select("*")
      .single();
    if (error) {
      console.error("[community] createComment", error);
      throw new Error("Não foi possível comentar.");
    }
    {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("xp_events").insert({ user_id: userId, source: "community_comment", xp: 3 });
    }
    return { comment: row, moderation: mod };
  });

export const deleteComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("community_comments").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível apagar.");
    return { ok: true };
  });

// ---------------- REPORTS ----------------

export const reportContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        target_type: z.enum(["post", "comment"]),
        target_id: z.string().uuid(),
        reason: z.string().trim().min(2).max(80),
        details: z.string().trim().max(500).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("community_reports").insert({
      reporter_id: userId,
      target_type: data.target_type,
      target_id: data.target_id,
      reason: data.reason,
      details: data.details ?? null,
    });
    if (error) throw new Error("Não foi possível enviar denúncia.");
    return { ok: true };
  });
