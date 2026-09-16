import { defineTool } from "@lovable.dev/mcp-js";
import { toolError, toolResult, userClient } from "../user-client";

const AREA_NAMES: Record<string, string> = {
  matematica: "Matemática",
  linguagens: "Linguagens",
  humanas: "Ciências Humanas",
  natureza: "Ciências da Natureza",
};
const QUESTION_AREAS: Record<string, string> = {
  m1: "matematica",
  m2: "matematica",
  m3: "matematica",
  l1: "linguagens",
  l2: "linguagens",
  l3: "linguagens",
  h1: "humanas",
  h2: "humanas",
  h3: "humanas",
  n1: "natureza",
  n2: "natureza",
  n3: "natureza",
};

export default defineTool({
  name: "get_my_weak_subjects",
  title: "Get my weak subjects",
  description:
    "Identify the signed-in student's weakest subjects from their latest diagnostic and active study plan.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) return toolError("Not authenticated");
    const db = userClient(ctx);
    const userId = ctx.getUserId();
    const [diagnosticResult, planResult] = await Promise.all([
      db
        .from("diagnostic_attempts")
        .select("answers, created_at")
        .eq("user_id", userId)
        .eq("is_latest", true)
        .maybeSingle(),
      db
        .from("study_plans")
        .select("weak_subjects, updated_at")
        .eq("user_id", userId)
        .in("status", ["active", "paused"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    const error = diagnosticResult.error ?? planResult.error;
    if (error) return toolError(error.message);
    const answers = diagnosticResult.data?.answers;
    const totals = new Map<string, { correct: number; total: number }>();
    if (answers && typeof answers === "object" && !Array.isArray(answers)) {
      for (const [questionId, rawValue] of Object.entries(answers)) {
        const area = QUESTION_AREAS[questionId];
        if (!area || typeof rawValue !== "number") continue;
        const current = totals.get(area) ?? { correct: 0, total: 0 };
        current.correct += rawValue;
        current.total += 1;
        totals.set(area, current);
      }
    }
    const diagnosticAreas = [...totals.entries()]
      .map(([area, value]) => ({
        area,
        subject: AREA_NAMES[area] ?? area,
        score: Math.round((value.correct / value.total) * 100),
      }))
      .sort((a, b) => a.score - b.score);
    const declared = planResult.data?.weak_subjects ?? [];
    return toolResult({
      weak_subjects: diagnosticAreas.length
        ? diagnosticAreas.filter((item) => item.score < 70)
        : declared.map((subject: string) => ({ subject, score: null })),
      diagnostic_areas: diagnosticAreas,
      source: diagnosticAreas.length
        ? "latest_diagnostic"
        : declared.length
          ? "active_study_plan"
          : "no_data",
      measured_at: diagnosticResult.data?.created_at ?? planResult.data?.updated_at ?? null,
    });
  },
});
