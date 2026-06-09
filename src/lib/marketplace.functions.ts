// Marketplace de Professores — Catálogo público + perfil
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type Course = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  cover_url: string | null;
  trailer_url: string | null;
  subject: string;
  level: "iniciante" | "intermediario" | "avancado";
  language: string;
  price_cents: number;
  original_price_cents: number | null;
  is_free: boolean;
  duration_minutes: number;
  total_lessons: number;
  what_you_learn: string[];
  requirements: string[];
  tags: string[];
  status: "draft" | "published" | "archived";
  published_at: string | null;
  total_students: number;
  avg_rating: number;
  rating_count: number;
  is_featured: boolean;
  is_bestseller: boolean;
  teacher_id: string;
  teacher?: TeacherProfile | null;
  created_at: string;
};

export type TeacherProfile = {
  user_id: string;
  slug: string;
  display_name: string;
  headline: string | null;
  bio: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  specialties: string[];
  badges: string[];
  social_instagram: string | null;
  social_youtube: string | null;
  social_linkedin: string | null;
  total_students: number;
  total_courses: number;
  avg_rating: number;
  rating_count: number;
  ranking_score: number;
  is_featured: boolean;
};

const COURSE_FIELDS =
  "id,slug,title,subtitle,description,cover_url,trailer_url,subject,level,language,price_cents,original_price_cents,is_free,duration_minutes,total_lessons,what_you_learn,requirements,tags,status,published_at,total_students,avg_rating,rating_count,is_featured,is_bestseller,teacher_id,created_at";

// --------- List courses (public catalog) ----------
export const listCourses = createServerFn({ method: "POST" })
  .inputValidator((data: {
    search?: string;
    subject?: string;
    level?: string;
    sort?: "popular" | "rating" | "new" | "price_asc" | "price_desc";
    onlyFree?: boolean;
    limit?: number;
  }) =>
    z
      .object({
        search: z.string().max(200).optional(),
        subject: z.string().max(80).optional(),
        level: z.enum(["iniciante", "intermediario", "avancado"]).optional(),
        sort: z.enum(["popular", "rating", "new", "price_asc", "price_desc"]).optional(),
        onlyFree: z.boolean().optional(),
        limit: z.number().int().min(1).max(60).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin.from("courses").select(COURSE_FIELDS).eq("status", "published");
    if (data.subject) q = q.eq("subject", data.subject);
    if (data.level) q = q.eq("level", data.level);
    if (data.onlyFree) q = q.eq("is_free", true);
    if (data.search) {
      const term = data.search.replace(/[%_]/g, "");
      q = q.or(`title.ilike.%${term}%,subtitle.ilike.%${term}%`);
    }
    switch (data.sort ?? "popular") {
      case "rating":
        q = q.order("avg_rating", { ascending: false }).order("rating_count", { ascending: false });
        break;
      case "new":
        q = q.order("published_at", { ascending: false, nullsFirst: false });
        break;
      case "price_asc":
        q = q.order("price_cents", { ascending: true });
        break;
      case "price_desc":
        q = q.order("price_cents", { ascending: false });
        break;
      default:
        q = q.order("total_students", { ascending: false }).order("avg_rating", { ascending: false });
    }
    q = q.limit(data.limit ?? 24);
    const { data: rows, error } = await q;
    if (error) throw error;
    const courses = (rows ?? []) as Course[];
    const teacherIds = Array.from(new Set(courses.map((c) => c.teacher_id)));
    if (!teacherIds.length) return { courses };
    const { data: teachers } = await supabaseAdmin
      .from("teacher_profiles")
      .select("user_id,slug,display_name,avatar_url,headline,badges,avg_rating,total_students")
      .in("user_id", teacherIds);
    const byId = new Map((teachers ?? []).map((t: any) => [t.user_id, t]));
    return {
      courses: courses.map((c) => ({ ...c, teacher: (byId.get(c.teacher_id) as any) ?? null })),
    };
  });

// --------- Get one course by slug ----------
export const getCourseBySlug = createServerFn({ method: "POST" })
  .inputValidator((data: { slug: string }) =>
    z.object({ slug: z.string().min(1).max(120) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: course, error } = await supabaseAdmin
      .from("courses")
      .select(COURSE_FIELDS)
      .eq("slug", data.slug)
      .eq("status", "published")
      .maybeSingle();
    if (error) throw error;
    if (!course) return { course: null };
    const { data: teacher } = await supabaseAdmin
      .from("teacher_profiles")
      .select("*")
      .eq("user_id", (course as Course).teacher_id)
      .maybeSingle();
    return { course: { ...(course as Course), teacher: (teacher as TeacherProfile) ?? null } };
  });

// --------- Get teacher profile + their courses ----------
export const getTeacherBySlug = createServerFn({ method: "POST" })
  .inputValidator((data: { slug: string }) =>
    z.object({ slug: z.string().min(1).max(120) }).parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: teacher, error } = await supabaseAdmin
      .from("teacher_profiles")
      .select("*")
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) throw error;
    if (!teacher) return { teacher: null, courses: [] };
    const { data: courses } = await supabaseAdmin
      .from("courses")
      .select(COURSE_FIELDS)
      .eq("teacher_id", (teacher as TeacherProfile).user_id)
      .eq("status", "published")
      .order("total_students", { ascending: false })
      .limit(24);
    return {
      teacher: teacher as TeacherProfile,
      courses: ((courses ?? []) as Course[]).map((c) => ({ ...c, teacher: teacher as TeacherProfile })),
    };
  });

// --------- Top teachers (ranking) ----------
export const listTopTeachers = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_profiles")
    .select("user_id,slug,display_name,headline,avatar_url,badges,avg_rating,rating_count,total_students,total_courses,ranking_score")
    .order("ranking_score", { ascending: false })
    .order("avg_rating", { ascending: false })
    .limit(12);
  if (error) throw error;
  return { teachers: (data ?? []) as TeacherProfile[] };
});
