/**
 * Métricas executivas do painel do professor.
 *
 * Retorna SOMENTE dados dos quais o professor autenticado é dono
 * (owner_id / owner das classes). RLS já filtra, mas mantemos os
 * filtros explícitos por segurança e clareza.
 *
 * Nenhuma alteração de schema — usa apenas tabelas existentes:
 *   classes, class_members, lessons_live, community_posts, community_comments,
 *   xp_events, user_progress, subscriptions (via has_role/permissões).
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type TeacherKpis = {
  totalStudents: number;
  activeStudents: number;      // com atividade nos últimos 7 dias (xp_events)
  totalClasses: number;
  totalLessons: number;         // aulas ao vivo criadas pelo professor
  upcomingLessons: number;      // scheduled no futuro
  liveNow: number;              // status = 'live'
  endedLessons: number;
  pendingComments: number;      // comentários da comunidade nas últimas 24h
  hoursWatched: number;         // somatório de replays disponíveis (aprox: nº replays * 1h)
  totalViews: number;           // proxy: número total de participações em aulas
};

export type TeacherTimeseriesPoint = {
  date: string; // YYYY-MM-DD
  newStudents: number;
  minutesStudied: number;
  engagement: number; // views + comentários no dia
};

export type TeacherRecentActivity = {
  id: string;
  kind: "class_join" | "lesson_scheduled" | "lesson_ended" | "comment";
  title: string;
  subtitle: string;
  at: string;
};

export type TeacherUpcomingLesson = {
  id: string;
  title: string;
  scheduled_at: string;
  class_name: string | null;
  status: "scheduled" | "live" | "ended" | "cancelled";
};

export type TeacherDashboardSnapshot = {
  kpis: TeacherKpis;
  timeseries: TeacherTimeseriesPoint[];
  activity: TeacherRecentActivity[];
  upcoming: TeacherUpcomingLesson[];
  topClasses: Array<{ id: string; name: string; members: number }>;
};

const DAYS = 30;

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function toDateKey(iso: string): string {
  return iso.slice(0, 10);
}

export const getTeacherDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TeacherDashboardSnapshot> => {
    const { supabase, userId } = context;
    const since = isoDaysAgo(DAYS);
    const sevenDaysAgo = isoDaysAgo(7);

    // Turmas do professor
    const { data: classes } = await supabase
      .from("classes")
      .select("id, name, created_at")
      .eq("owner_id", userId)
      .eq("is_active", true);

    const classIds = (classes ?? []).map((c) => c.id);

    // Membros (alunos) dessas turmas
    const { data: members } = classIds.length
      ? await supabase
          .from("class_members")
          .select("class_id, user_id, role, joined_at")
          .in("class_id", classIds)
          .eq("role", "student")
      : { data: [] as Array<{ class_id: string; user_id: string; role: string; joined_at: string }> };

    const studentIds = Array.from(new Set((members ?? []).map((m) => m.user_id)));

    // Alunos ativos (xp_events nos últimos 7 dias)
    let activeStudents = 0;
    if (studentIds.length) {
      const { data: xp } = await supabase
        .from("xp_events")
        .select("user_id, created_at")
        .in("user_id", studentIds)
        .gte("created_at", sevenDaysAgo);
      activeStudents = new Set((xp ?? []).map((r) => r.user_id)).size;
    }

    // Aulas ao vivo do professor
    const { data: lessons } = await supabase
      .from("lessons_live")
      .select("id, title, scheduled_at, ended_at, status, class_id, recording_path")
      .eq("owner_id", userId)
      .order("scheduled_at", { ascending: false })
      .limit(500);

    const now = Date.now();
    const totalLessons = lessons?.length ?? 0;
    const upcomingLessons = (lessons ?? []).filter(
      (l) => l.status === "scheduled" && new Date(l.scheduled_at).getTime() > now,
    ).length;
    const liveNow = (lessons ?? []).filter((l) => l.status === "live").length;
    const endedLessons = (lessons ?? []).filter((l) => l.status === "ended").length;
    const replaysAvailable = (lessons ?? []).filter((l) => !!l.recording_path).length;

    // Comentários pendentes: últimas 24h em posts do professor
    const { data: myPosts } = await supabase
      .from("community_posts")
      .select("id")
      .eq("author_id", userId)
      .limit(500);
    const postIds = (myPosts ?? []).map((p) => p.id);
    let pendingComments = 0;
    if (postIds.length) {
      const { count } = await supabase
        .from("community_comments")
        .select("id", { count: "exact", head: true })
        .in("post_id", postIds)
        .gte("created_at", isoDaysAgo(1));
      pendingComments = count ?? 0;
    }

    // Timeseries — 30 dias
    const bucket = new Map<string, TeacherTimeseriesPoint>();
    for (let i = DAYS - 1; i >= 0; i--) {
      const key = toDateKey(isoDaysAgo(i));
      bucket.set(key, { date: key, newStudents: 0, minutesStudied: 0, engagement: 0 });
    }
    (members ?? []).forEach((m) => {
      const k = toDateKey(m.joined_at);
      const p = bucket.get(k);
      if (p) p.newStudents += 1;
    });
    if (studentIds.length) {
      const { data: xpAll } = await supabase
        .from("xp_events")
        .select("xp, created_at, user_id")
        .in("user_id", studentIds)
        .gte("created_at", since);
      (xpAll ?? []).forEach((e) => {
        const k = toDateKey(e.created_at);
        const p = bucket.get(k);
        if (p) {
          // Cada XP ≈ 0.5 min estudado (heurística coerente com o resto do produto)
          p.minutesStudied += Math.max(1, Math.round(Number(e.xp ?? 0) * 0.5));
          p.engagement += 1;
        }
      });
    }
    (lessons ?? []).forEach((l) => {
      const k = toDateKey(l.scheduled_at);
      const p = bucket.get(k);
      if (p) p.engagement += 2;
    });
    const timeseries = Array.from(bucket.values());

    // Atividade recente
    const activity: TeacherRecentActivity[] = [];
    (members ?? [])
      .slice()
      .sort((a, b) => (a.joined_at < b.joined_at ? 1 : -1))
      .slice(0, 5)
      .forEach((m) =>
        activity.push({
          id: `join-${m.class_id}-${m.user_id}`,
          kind: "class_join",
          title: "Novo aluno entrou na turma",
          subtitle: (classes ?? []).find((c) => c.id === m.class_id)?.name ?? "Turma",
          at: m.joined_at,
        }),
      );
    (lessons ?? [])
      .slice(0, 5)
      .forEach((l) =>
        activity.push({
          id: `lesson-${l.id}`,
          kind: l.status === "ended" ? "lesson_ended" : "lesson_scheduled",
          title: l.status === "ended" ? "Aula finalizada" : "Aula agendada",
          subtitle: l.title,
          at: l.scheduled_at,
        }),
      );
    activity.sort((a, b) => (a.at < b.at ? 1 : -1));

    // Próximas aulas (limite 5)
    const upcoming: TeacherUpcomingLesson[] = (lessons ?? [])
      .filter((l) => l.status !== "ended" && l.status !== "cancelled")
      .filter((l) => new Date(l.scheduled_at).getTime() >= now - 60 * 60 * 1000)
      .sort((a, b) => (a.scheduled_at < b.scheduled_at ? -1 : 1))
      .slice(0, 5)
      .map((l) => ({
        id: l.id,
        title: l.title,
        scheduled_at: l.scheduled_at,
        class_name: (classes ?? []).find((c) => c.id === l.class_id)?.name ?? null,
        status: l.status as TeacherUpcomingLesson["status"],
      }));

    // Turmas com mais alunos
    const memberCountByClass = new Map<string, number>();
    (members ?? []).forEach((m) =>
      memberCountByClass.set(m.class_id, (memberCountByClass.get(m.class_id) ?? 0) + 1),
    );
    const topClasses = (classes ?? [])
      .map((c) => ({ id: c.id, name: c.name, members: memberCountByClass.get(c.id) ?? 0 }))
      .sort((a, b) => b.members - a.members)
      .slice(0, 5);

    const kpis: TeacherKpis = {
      totalStudents: studentIds.length,
      activeStudents,
      totalClasses: classes?.length ?? 0,
      totalLessons,
      upcomingLessons,
      liveNow,
      endedLessons,
      pendingComments,
      hoursWatched: Math.round(replaysAvailable * 1.2), // heurística
      totalViews: totalLessons + (members?.length ?? 0),
    };

    return { kpis, timeseries, activity: activity.slice(0, 8), upcoming, topClasses };
  });
