/**
 * Alunos do professor — agrega membros das turmas do professor com
 * progresso, plano e atividade. Somente leitura.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type TeacherStudentRow = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  plan: string | null;
  subscription_status: string | null;
  classes: string[];
  joined_at: string;
  last_activity: string | null;
  xp_total: number;
  level: number;
  streak_days: number;
  progress: number; // 0-100 (proxy por XP no nível)
};

const ListInput = z.object({
  search: z.string().trim().max(120).optional(),
  classId: z.string().uuid().optional(),
  page: z.number().int().min(1).max(500).default(1),
  pageSize: z.number().int().min(5).max(100).default(20),
});

export const listTeacherStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ListInput.parse(d ?? {}))
  .handler(async ({ context, data }) => {
    const { supabase, userId } = context;

    const { data: classes, error: cErr } = await supabase
      .from("classes")
      .select("id,name")
      .eq("owner_id", userId);
    if (cErr) throw cErr;

    const classList = (classes ?? []).map((c) => ({ id: c.id as string, name: c.name as string }));
    const classIds = classList.map((c) => c.id);
    if (classIds.length === 0) {
      return { rows: [] as TeacherStudentRow[], total: 0, classes: classList };
    }

    let memberQuery = supabase
      .from("class_members")
      .select("user_id,class_id,role,joined_at:created_at")
      .in("class_id", data.classId ? [data.classId] : classIds);
    memberQuery = memberQuery.neq("user_id", userId);
    const { data: members, error: mErr } = await memberQuery;
    if (mErr) throw mErr;

    const byUser = new Map<string, { classes: string[]; joined_at: string }>();
    for (const m of members ?? []) {
      const uid = m.user_id as string;
      const cname = classList.find((c) => c.id === m.class_id)?.name ?? "Turma";
      const cur = byUser.get(uid);
      const joined = (m as { joined_at?: string }).joined_at ?? new Date().toISOString();
      if (cur) cur.classes.push(cname);
      else byUser.set(uid, { classes: [cname], joined_at: joined });
    }

    const ids = [...byUser.keys()];
    if (ids.length === 0) return { rows: [], total: 0, classes: classList };

    const [{ data: profiles }, { data: progress }, { data: subs }] = await Promise.all([
      supabase.from("profiles").select("id,display_name,avatar_url").in("id", ids),
      supabase.from("user_progress").select("user_id,xp_total,level,streak_days,last_xp_date").in("user_id", ids),
      supabase.from("subscriptions").select("user_id,plan,status").in("user_id", ids),
    ]);

    const profById = new Map((profiles ?? []).map((p) => [p.id as string, p]));
    const progById = new Map((progress ?? []).map((p) => [p.user_id as string, p]));
    const subById = new Map((subs ?? []).map((s) => [s.user_id as string, s]));

    let rows: TeacherStudentRow[] = ids.map((id) => {
      const p = profById.get(id) as { display_name?: string | null; avatar_url?: string | null } | undefined;
      const pr = progById.get(id) as
        | { xp_total?: number; level?: number; streak_days?: number; last_xp_date?: string | null }
        | undefined;
      const sub = subById.get(id) as { plan?: string | null; status?: string | null } | undefined;
      const xp = pr?.xp_total ?? 0;
      return {
        id,
        display_name: p?.display_name ?? null,
        avatar_url: p?.avatar_url ?? null,
        plan: sub?.plan ?? null,
        subscription_status: sub?.status ?? null,
        classes: byUser.get(id)?.classes ?? [],
        joined_at: byUser.get(id)?.joined_at ?? "",
        last_activity: pr?.last_xp_date ?? null,
        xp_total: xp,
        level: pr?.level ?? 1,
        streak_days: pr?.streak_days ?? 0,
        progress: Math.min(100, Math.round(((xp % 500) / 500) * 100)),
      };
    });

    const term = data.search?.toLowerCase();
    if (term) {
      rows = rows.filter((r) => (r.display_name ?? "").toLowerCase().includes(term));
    }
    rows.sort((a, b) => b.xp_total - a.xp_total);

    const total = rows.length;
    const start = (data.page - 1) * data.pageSize;
    return { rows: rows.slice(start, start + data.pageSize), total, classes: classList };
  });
