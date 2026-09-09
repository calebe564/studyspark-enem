// Etapa 12 - Marketplace / Monetização do Professor
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTeacherRole } from "./teacher-guard.server";

export type TeacherCoupon = {
  id: string;
  teacher_id: string;
  course_id: string | null;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  max_uses: number | null;
  uses_count: number;
  valid_from: string;
  valid_until: string | null;
  is_active: boolean;
  created_at: string;
};

export type TeacherSale = {
  id: string;
  course_id: string;
  student_id: string | null;
  coupon_id: string | null;
  gross_cents: number;
  discount_cents: number;
  net_cents: number;
  platform_fee_cents: number;
  status: "paid" | "refunded" | "pending";
  created_at: string;
};

export type CoursePricing = {
  id: string;
  title: string;
  status: string;
  price_cents: number;
  original_price_cents: number | null;
  is_free: boolean;
  total_students: number;
};

export type MarketplaceOverview = {
  totalRevenueCents: number;
  monthRevenueCents: number;
  totalSales: number;
  refunds: number;
  avgTicketCents: number;
  activeCoupons: number;
  revenueByCourse: { course_id: string; title: string; revenue_cents: number; sales: number }[];
  timeseries: { date: string; revenue_cents: number; sales: number }[];
};

// ------------------- PRICING -------------------
export const listCoursePricing = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CoursePricing[]> => {
    const { data, error } = await context.supabase
      .from("courses")
      .select("id,title,status,price_cents,original_price_cents,is_free,total_students")
      .eq("teacher_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as CoursePricing[];
  });

export const updateCoursePricing = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: {
    course_id: string;
    price_cents: number;
    original_price_cents?: number | null;
    is_free?: boolean;
  }) => z.object({
    course_id: z.string().uuid(),
    price_cents: z.number().int().min(0),
    original_price_cents: z.number().int().min(0).nullable().optional(),
    is_free: z.boolean().optional(),
  }).parse(d))
  .handler(async ({ context, data }) => {
    const patch: { price_cents: number; is_free: boolean; original_price_cents?: number | null } = {
      price_cents: data.is_free ? 0 : data.price_cents,
      is_free: !!data.is_free,
    };
    if (data.original_price_cents !== undefined) patch.original_price_cents = data.original_price_cents;
    const { error } = await context.supabase
      .from("courses").update(patch).eq("id", data.course_id).eq("teacher_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

// ------------------- COUPONS -------------------
export const listCoupons = createServerFn({ method: "GET" })
  .middleware([requireTeacherRole])
  .handler(async ({ context }): Promise<TeacherCoupon[]> => {
    const { data, error } = await context.supabase
      .from("teacher_coupons").select("*")
      .eq("teacher_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as TeacherCoupon[];
  });

export const createCoupon = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: {
    code: string;
    discount_type: "percent" | "fixed";
    discount_value: number;
    course_id?: string | null;
    max_uses?: number | null;
    valid_until?: string | null;
  }) => z.object({
    code: z.string().min(3).max(32).regex(/^[A-Z0-9_-]+$/i),
    discount_type: z.enum(["percent", "fixed"]),
    discount_value: z.number().int().min(1),
    course_id: z.string().uuid().nullable().optional(),
    max_uses: z.number().int().min(1).nullable().optional(),
    valid_until: z.string().nullable().optional(),
  }).parse(d))
  .handler(async ({ context, data }) => {
    if (data.discount_type === "percent" && data.discount_value > 100) {
      throw new Error("Percentual máximo é 100.");
    }
    const { data: row, error } = await context.supabase
      .from("teacher_coupons")
      .insert({
        teacher_id: context.userId,
        code: data.code.toUpperCase(),
        discount_type: data.discount_type,
        discount_value: data.discount_value,
        course_id: data.course_id ?? null,
        max_uses: data.max_uses ?? null,
        valid_until: data.valid_until ?? null,
      })
      .select("*").single();
    if (error) throw error;
    return row as TeacherCoupon;
  });

export const toggleCoupon = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: { id: string; is_active: boolean }) =>
    z.object({ id: z.string().uuid(), is_active: z.boolean() }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("teacher_coupons").update({ is_active: data.is_active })
      .eq("id", data.id).eq("teacher_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

export const deleteCoupon = createServerFn({ method: "POST" })
  .middleware([requireTeacherRole])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase
      .from("teacher_coupons").delete()
      .eq("id", data.id).eq("teacher_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

// ------------------- OVERVIEW / REVENUE -------------------
export const getMarketplaceOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MarketplaceOverview> => {
    const [salesRes, couponsRes, coursesRes] = await Promise.all([
      context.supabase.from("teacher_sales")
        .select("id,course_id,net_cents,status,created_at")
        .eq("teacher_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(2000),
      context.supabase.from("teacher_coupons")
        .select("id,is_active,valid_until")
        .eq("teacher_id", context.userId),
      context.supabase.from("courses")
        .select("id,title")
        .eq("teacher_id", context.userId),
    ]);

    const sales = (salesRes.data ?? []) as Array<{
      id: string; course_id: string; net_cents: number; status: string; created_at: string;
    }>;
    const coupons = couponsRes.data ?? [];
    const courses = new Map<string, string>();
    (coursesRes.data ?? []).forEach((c: { id: string; title: string }) => courses.set(c.id, c.title));

    const paid = sales.filter((s) => s.status === "paid");
    const totalRevenueCents = paid.reduce((a, s) => a + (s.net_cents || 0), 0);
    const refunds = sales.filter((s) => s.status === "refunded").length;

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const monthRevenueCents = paid
      .filter((s) => s.created_at >= monthStart)
      .reduce((a, s) => a + (s.net_cents || 0), 0);

    const byCourse = new Map<string, { revenue_cents: number; sales: number }>();
    paid.forEach((s) => {
      const cur = byCourse.get(s.course_id) ?? { revenue_cents: 0, sales: 0 };
      cur.revenue_cents += s.net_cents || 0;
      cur.sales += 1;
      byCourse.set(s.course_id, cur);
    });
    const revenueByCourse = Array.from(byCourse.entries())
      .map(([course_id, v]) => ({
        course_id,
        title: courses.get(course_id) ?? "Curso removido",
        ...v,
      }))
      .sort((a, b) => b.revenue_cents - a.revenue_cents);

    // Timeseries últimos 30 dias
    const days: { date: string; revenue_cents: number; sales: number }[] = [];
    const map = new Map<string, { revenue_cents: number; sales: number }>();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      map.set(key, { revenue_cents: 0, sales: 0 });
    }
    paid.forEach((s) => {
      const key = s.created_at.slice(0, 10);
      const cur = map.get(key);
      if (cur) { cur.revenue_cents += s.net_cents || 0; cur.sales += 1; }
    });
    map.forEach((v, k) => days.push({ date: k, ...v }));

    const activeCoupons = coupons.filter((c: { is_active: boolean; valid_until: string | null }) =>
      c.is_active && (!c.valid_until || c.valid_until > new Date().toISOString())).length;

    return {
      totalRevenueCents,
      monthRevenueCents,
      totalSales: paid.length,
      refunds,
      avgTicketCents: paid.length ? Math.round(totalRevenueCents / paid.length) : 0,
      activeCoupons,
      revenueByCourse,
      timeseries: days,
    };
  });

export const listRecentSales = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TeacherSale[]> => {
    const { data, error } = await context.supabase
      .from("teacher_sales")
      .select("*")
      .eq("teacher_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data ?? []) as TeacherSale[];
  });
