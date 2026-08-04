/**
 * Avaliações recebidas pelo professor: listagem, resposta e métricas.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type TeacherReview = {
  id: string;
  course_id: string | null;
  course_title: string | null;
  student_id: string;
  student_name: string | null;
  rating: number;
  comment: string | null;
  reply: string | null;
  replied_at: string | null;
  is_published: boolean;
  created_at: string;
};

export type ReviewsOverview = {
  average: number;
  total: number;
  pendingReplies: number;
  distribution: { rating: number; count: number }[];
};

export const listTeacherReviews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        search: z.string().trim().max(120).optional(),
        rating: z.number().int().min(1).max(5).optional(),
        onlyUnanswered: z.boolean().optional(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ context, data }): Promise<{ reviews: TeacherReview[]; overview: ReviewsOverview }> => {
    const { supabase, userId } = context;
    const { data: rows, error } = await supabase
      .from("teacher_reviews")
      .select("*")
      .eq("teacher_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const list = rows ?? [];
    const courseIds = [...new Set(list.map((r) => r.course_id).filter(Boolean))] as string[];
    const studentIds = [...new Set(list.map((r) => r.student_id))] as string[];

    const [{ data: courses }, { data: profiles }] = await Promise.all([
      courseIds.length
        ? supabase.from("courses").select("id,title").in("id", courseIds)
        : Promise.resolve({ data: [] as { id: string; title: string }[] }),
      studentIds.length
        ? supabase.from("profiles").select("id,display_name").in("id", studentIds)
        : Promise.resolve({ data: [] as { id: string; display_name: string | null }[] }),
    ]);
    const courseById = new Map((courses ?? []).map((c) => [c.id as string, c.title as string]));
    const nameById = new Map((profiles ?? []).map((p) => [p.id as string, p.display_name as string | null]));

    let reviews: TeacherReview[] = list.map((r) => ({
      id: r.id as string,
      course_id: (r.course_id as string | null) ?? null,
      course_title: r.course_id ? (courseById.get(r.course_id as string) ?? null) : null,
      student_id: r.student_id as string,
      student_name: nameById.get(r.student_id as string) ?? null,
      rating: r.rating as number,
      comment: (r.comment as string | null) ?? null,
      reply: (r.reply as string | null) ?? null,
      replied_at: (r.replied_at as string | null) ?? null,
      is_published: r.is_published as boolean,
      created_at: r.created_at as string,
    }));

    const total = reviews.length;
    const average = total ? reviews.reduce((s, r) => s + r.rating, 0) / total : 0;
    const distribution = [5, 4, 3, 2, 1].map((rating) => ({
      rating,
      count: reviews.filter((r) => r.rating === rating).length,
    }));
    const pendingReplies = reviews.filter((r) => !r.reply).length;

    const term = data.search?.toLowerCase();
    if (term) {
      reviews = reviews.filter(
        (r) =>
          (r.comment ?? "").toLowerCase().includes(term) ||
          (r.student_name ?? "").toLowerCase().includes(term) ||
          (r.course_title ?? "").toLowerCase().includes(term),
      );
    }
    if (data.rating) reviews = reviews.filter((r) => r.rating === data.rating);
    if (data.onlyUnanswered) reviews = reviews.filter((r) => !r.reply);

    return { reviews, overview: { average, total, pendingReplies, distribution } };
  });

export const replyToReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; reply: string }) =>
    z.object({ id: z.string().uuid(), reply: z.string().trim().min(1).max(2000) }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("teacher_reviews")
      .update({ reply: data.reply, replied_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("teacher_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });
