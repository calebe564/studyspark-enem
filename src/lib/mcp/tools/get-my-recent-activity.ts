import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { toolError, toolResult, userClient } from "../user-client";

type JsonPrimitive = string | number | boolean | null;
type Activity = {
  type: string;
  occurred_at: string;
  title: string;
  details: Record<string, JsonPrimitive | undefined>;
};

export default defineTool({
  name: "get_my_recent_activity",
  title: "Get my recent activity",
  description: "List recent XP events, completed study tasks and diagnostics for the signed-in student.",
  inputSchema: { limit: z.number().int().min(1).max(100).optional().describe("Maximum activities to return. Defaults to 20.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit }, ctx) => {
    if (!ctx.isAuthenticated()) return toolError("Not authenticated");
    const take = limit ?? 20;
    const db = userClient(ctx);
    const userId = ctx.getUserId();
    const [xpResult, tasksResult, diagnosticsResult] = await Promise.all([
      db.from("xp_events").select("id, source, area, xp, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(take),
      db.from("study_tasks").select("id, topic, area, kind, duration_minutes, completed_at").eq("user_id", userId).eq("status", "done").not("completed_at", "is", null).order("completed_at", { ascending: false }).limit(take),
      db.from("diagnostic_attempts").select("id, current_score, level, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(take),
    ]);
    const error = xpResult.error ?? tasksResult.error ?? diagnosticsResult.error;
    if (error) return toolError(error.message);
    const activities: Activity[] = [
      ...(xpResult.data ?? []).map((row) => ({ type: "xp_earned", occurred_at: row.created_at, title: `Ganhou ${row.xp} XP`, details: { source: row.source, area: row.area, xp: row.xp } })),
      ...(tasksResult.data ?? []).filter((row) => row.completed_at).map((row) => ({ type: "study_task_completed", occurred_at: row.completed_at as string, title: row.topic, details: { kind: row.kind, area: row.area, duration_minutes: row.duration_minutes } })),
      ...(diagnosticsResult.data ?? []).map((row) => ({ type: "diagnostic_completed", occurred_at: row.created_at, title: "Diagnóstico concluído", details: { current_score: row.current_score, level: row.level } })),
    ].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)).slice(0, take);
    return toolResult({ activities, count: activities.length });
  },
});