import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ensurePremium } from "@/lib/premium-guard.server";
import { DEFAULT_LESSON_ID, LESSON_CATALOG } from "@/lib/lessons-data.server";

const Input = z.object({
  lessonId: z.string().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/).optional(),
});

/**
 * Returns the playable URL + metadata for a premium lesson.
 * Premium-gated: 401 without auth, 402 without active subscription.
 */
export const getPremiumLesson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const id = data.lessonId ?? DEFAULT_LESSON_ID;
    await ensurePremium(context.userId, {
      resource: `lesson:${id}`,
      metadata: { lessonId: id },
    });
    const lesson = LESSON_CATALOG[id];
    if (!lesson) {
      throw new Response("Aula não encontrada.", { status: 404 });
    }
    return {
      id: lesson.id,
      title: lesson.title,
      module: lesson.module,
      videoUrl: lesson.videoUrl,
    };
  });
