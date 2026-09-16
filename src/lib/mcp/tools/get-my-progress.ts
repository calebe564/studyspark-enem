import { defineTool } from "@lovable.dev/mcp-js";
import { toolError, toolResult, userClient } from "../user-client";

export default defineTool({
  name: "get_my_progress",
  title: "Get my progress",
  description: "Return the signed-in student's XP, level, streak, recent XP and study-task progress.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) return toolError("Not authenticated");
    const db = userClient(ctx);
    const userId = ctx.getUserId();
    const since7 = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const since30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const [progressResult, xpResult, tasksResult, diagnosticResult] = await Promise.all([
      db.from("user_progress").select("xp_total, level, streak_days, last_xp_date, updated_at").eq("user_id", userId).maybeSingle(),
      db.from("xp_events").select("xp, created_at").eq("user_id", userId).gte("created_at", since30),
      db.from("study_tasks").select("status, duration_minutes, completed_at").eq("user_id", userId).gte("scheduled_date", since30.slice(0, 10)),
      db.from("diagnostic_attempts").select("current_score, target_score, level, created_at").eq("user_id", userId).eq("is_latest", true).maybeSingle(),
    ]);
    const error = progressResult.error ?? xpResult.error ?? tasksResult.error ?? diagnosticResult.error;
    if (error) return toolError(error.message);
    const xpRows = xpResult.data ?? [];
    const tasks = tasksResult.data ?? [];
    const completed = tasks.filter((task) => task.status === "done");
    return toolResult({
      progress: progressResult.data ?? { xp_total: 0, level: 1, streak_days: 0, last_xp_date: null, updated_at: null },
      xp_last_7_days: xpRows.filter((row) => row.created_at >= since7).reduce((sum, row) => sum + row.xp, 0),
      xp_last_30_days: xpRows.reduce((sum, row) => sum + row.xp, 0),
      study_tasks_last_30_days: {
        total: tasks.length,
        completed: completed.length,
        completion_rate: tasks.length ? Math.round((completed.length / tasks.length) * 100) : 0,
        completed_minutes: completed.reduce((sum, task) => sum + task.duration_minutes, 0),
      },
      latest_diagnostic: diagnosticResult.data ?? null,
    });
  },
});