/**
 * Mensagens internas do professor (conversas 1:1 com alunos, admins e suporte).
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";
import { assertCanMessagePeer, assertThreadParticipant } from "./teacher-messages.server";

export type ThreadPeerKind = "student" | "admin" | "support";

export type TeacherThread = {
  id: string;
  peer_id: string;
  peer_name: string | null;
  peer_kind: ThreadPeerKind;
  subject: string | null;
  last_message_at: string;
  last_message: string | null;
  unread: number;
};

export type ThreadMessage = {
  id: string;
  sender_id: string;
  body: string;
  attachment_url: string | null;
  attachment_name: string | null;
  read_at: string | null;
  created_at: string;
};

export const listThreads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TeacherThread[]> => {
    const { supabase, userId } = context;
    const { data: threads, error } = await supabase
      .from("teacher_threads")
      .select("*")
      .or(`teacher_id.eq.${userId},peer_id.eq.${userId}`)
      .order("last_message_at", { ascending: false });
    if (error) throw error;
    const list = threads ?? [];
    if (list.length === 0) return [];

    const peerIds = list.map((t) => (t.teacher_id === userId ? t.peer_id : t.teacher_id)) as string[];
    const [{ data: profiles }, { data: msgs }] = await Promise.all([
      supabase.from("profiles").select("id,display_name").in("id", peerIds),
      supabase
        .from("teacher_thread_messages")
        .select("thread_id,body,sender_id,read_at,created_at")
        .in("thread_id", list.map((t) => t.id as string))
        .order("created_at", { ascending: false }),
    ]);
    const nameById = new Map((profiles ?? []).map((p) => [p.id as string, p.display_name as string | null]));

    return list.map((t) => {
      const peerId = (t.teacher_id === userId ? t.peer_id : t.teacher_id) as string;
      const mine = (msgs ?? []).filter((m) => m.thread_id === t.id);
      return {
        id: t.id as string,
        peer_id: peerId,
        peer_name: nameById.get(peerId) ?? null,
        peer_kind: (t.peer_kind as ThreadPeerKind) ?? "student",
        subject: (t.subject as string | null) ?? null,
        last_message_at: t.last_message_at as string,
        last_message: (mine[0]?.body as string | undefined) ?? null,
        unread: mine.filter((m) => m.sender_id !== userId && !m.read_at).length,
      };
    });
  });

export const getThreadMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { threadId: string }) => z.object({ threadId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }): Promise<ThreadMessage[]> => {
    const { supabase, userId } = context;
    const { data: rows, error } = await supabase
      .from("teacher_thread_messages")
      .select("*")
      .eq("thread_id", data.threadId)
      .order("created_at", { ascending: true });
    if (error) throw error;

    const unread = (rows ?? []).filter((m) => m.sender_id !== userId && !m.read_at).map((m) => m.id as string);
    if (unread.length) {
      await supabase
        .from("teacher_thread_messages")
        .update({ read_at: new Date().toISOString() })
        .in("id", unread);
    }
    return (rows ?? []) as ThreadMessage[];
  });

export const startThread = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: { peerId: string; peerKind?: ThreadPeerKind; subject?: string }) =>
    z
      .object({
        peerId: z.string().uuid(),
        peerKind: z.enum(["student", "admin", "support"]).default("student"),
        subject: z.string().trim().max(160).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    await assertCanMessagePeer(supabase, userId, data.peerId);

    const { data: existing } = await supabase
      .from("teacher_threads")
      .select("id")
      .eq("teacher_id", userId)
      .eq("peer_id", data.peerId)
      .maybeSingle();
    if (existing?.id) return { id: existing.id as string };

    const { data: created, error } = await supabase
      .from("teacher_threads")
      .insert({
        teacher_id: userId,
        peer_id: data.peerId,
        peer_kind: data.peerKind,
        subject: data.subject ?? null,
      })
      .select("id")
      .single();
    if (error) throw error;
    return { id: created.id as string };
  });


export const sendThreadMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { threadId: string; body: string; attachment_url?: string; attachment_name?: string }) =>
    z
      .object({
        threadId: z.string().uuid(),
        body: z.string().trim().min(1).max(4000),
        attachment_url: z.string().url().max(2000).optional(),
        attachment_name: z.string().trim().max(200).optional(),
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;
    await assertThreadParticipant(supabase, data.threadId, userId);
    const { error } = await supabase.from("teacher_thread_messages").insert({
      thread_id: data.threadId,
      sender_id: userId,
      body: data.body,
      attachment_url: data.attachment_url ?? null,
      attachment_name: data.attachment_name ?? null,
    });
    if (error) throw error;
    await supabase
      .from("teacher_threads")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", data.threadId);
    return { ok: true };
  });

export const deleteThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { threadId: string }) => z.object({ threadId: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("teacher_threads")
      .delete()
      .eq("id", data.threadId)
      .eq("teacher_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });
