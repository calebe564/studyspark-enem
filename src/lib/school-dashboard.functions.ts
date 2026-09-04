// Dashboard do diretor escolar. Todo dado é real: vem das tabelas do módulo
// Escolas Parceiras (schools, school_students, school_classrooms,
// school_contracts) escopado à própria escola do usuário logado — nunca
// dado de outra escola, verificado no backend via school_directors.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function getMySchoolId(userId: string): Promise<string> {
  const { supabaseAdmin: supabaseAdminTyped } = await import("@/integrations/supabase/client.server");
  // Tabelas de Escolas Parceiras ainda ausentes nos tipos gerados do banco.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabaseAdmin = supabaseAdminTyped as any;
  const { data, error } = await supabaseAdmin
    .from("school_directors")
    .select("school_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) {
    throw new Response("Você não é diretor(a) de nenhuma escola.", { status: 403 });
  }
  return data.school_id;
}

export type SchoolDashboardData = {
  school: {
    id: string;
    tradeName: string;
    schoolCode: string;
    status: string;
    studentLimit: number | null;
  };
  contract: {
    planName: string | null;
    billingCycle: string;
    priceCents: number;
    status: string;
    trialEndDate: string | null;
    firstBillingDate: string | null;
  } | null;
  totals: {
    studentsTotal: number;
    studentsActive: number;
    classroomsTotal: number;
  };
};

export const getSchoolDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SchoolDashboardData> => {
    const { supabaseAdmin: supabaseAdminTyped } = await import("@/integrations/supabase/client.server");
    // Tabelas de Escolas Parceiras ainda ausentes nos tipos gerados do banco.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabaseAdmin = supabaseAdminTyped as any;
    const schoolId = await getMySchoolId(context.userId);

    const { data: school, error: schoolError } = await supabaseAdmin
      .from("schools")
      .select("id, trade_name, school_code, status, student_limit")
      .eq("id", schoolId)
      .single();
    if (schoolError) throw new Response(schoolError.message, { status: 500 });

    const { data: contract } = await supabaseAdmin
      .from("school_contracts")
      .select(
        "plan_id, billing_cycle, price_cents_snapshot, status, trial_end_date, first_billing_date, school_plans(name)",
      )
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { count: studentsTotal } = await supabaseAdmin
      .from("school_students")
      .select("id", { count: "exact", head: true })
      .eq("school_id", schoolId);

    const { count: studentsActive } = await supabaseAdmin
      .from("school_students")
      .select("id", { count: "exact", head: true })
      .eq("school_id", schoolId)
      .eq("status", "active");

    const { count: classroomsTotal } = await supabaseAdmin
      .from("school_classrooms")
      .select("id", { count: "exact", head: true })
      .eq("school_id", schoolId);

    return {
      school: {
        id: school.id,
        tradeName: school.trade_name,
        schoolCode: school.school_code,
        status: school.status,
        studentLimit: school.student_limit,
      },
      contract: contract
        ? {
            planName: (contract.school_plans as { name: string } | null)?.name ?? null,
            billingCycle: contract.billing_cycle,
            priceCents: contract.price_cents_snapshot,
            status: contract.status,
            trialEndDate: contract.trial_end_date,
            firstBillingDate: contract.first_billing_date,
          }
        : null,
      totals: {
        studentsTotal: studentsTotal ?? 0,
        studentsActive: studentsActive ?? 0,
        classroomsTotal: classroomsTotal ?? 0,
      },
    };
  });

export type SchoolStudentRow = {
  id: string;
  fullName: string;
  email: string;
  classroomName: string | null;
  status: string;
  createdAt: string;
};

export const listSchoolStudents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ students: SchoolStudentRow[] }> => {
    const { supabaseAdmin: supabaseAdminTyped } = await import("@/integrations/supabase/client.server");
    // Tabelas de Escolas Parceiras ainda ausentes nos tipos gerados do banco.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabaseAdmin = supabaseAdminTyped as any;
    const schoolId = await getMySchoolId(context.userId);

    const { data, error } = await supabaseAdmin
      .from("school_students")
      .select("id, full_name, email, status, created_at, school_classrooms(name)")
      .eq("school_id", schoolId)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Response(error.message, { status: 500 });

    const students: SchoolStudentRow[] = // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (data ?? []).map((s: any) => ({
      id: s.id,
      fullName: s.full_name,
      email: s.email,
      classroomName: (s.school_classrooms as { name: string } | null)?.name ?? null,
      status: s.status,
      createdAt: s.created_at,
    }));
    return { students };
  });

export type SchoolClassroomRow = {
  id: string;
  name: string;
  grade: string | null;
  classroomCode: string;
  codeActive: boolean;
  studentCount: number;
};

export const listSchoolClassrooms = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ classrooms: SchoolClassroomRow[] }> => {
    const { supabaseAdmin: supabaseAdminTyped } = await import("@/integrations/supabase/client.server");
    // Tabelas de Escolas Parceiras ainda ausentes nos tipos gerados do banco.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const supabaseAdmin = supabaseAdminTyped as any;
    const schoolId = await getMySchoolId(context.userId);

    const { data: classrooms, error } = await supabaseAdmin
      .from("school_classrooms")
      .select("id, name, grade, classroom_code, code_active")
      .eq("school_id", schoolId)
      .order("name", { ascending: true });
    if (error) throw new Response(error.message, { status: 500 });

    const { data: students } = await supabaseAdmin
      .from("school_students")
      .select("classroom_id")
      .eq("school_id", schoolId);

    const countByClassroom = new Map<string, number>();
    for (const s of students ?? []) {
      if (!s.classroom_id) continue;
      countByClassroom.set(s.classroom_id, (countByClassroom.get(s.classroom_id) ?? 0) + 1);
    }

    const result: SchoolClassroomRow[] = // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (classrooms ?? []).map((c: any) => ({
      id: c.id,
      name: c.name,
      grade: c.grade,
      classroomCode: c.classroom_code,
      codeActive: c.code_active,
      studentCount: countByClassroom.get(c.id) ?? 0,
    }));
    return { classrooms: result };
  });
