import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  name: z.string().trim().max(120).optional().nullable(),
  source: z.string().trim().max(80).optional().nullable(),
});

export const captureLead = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("marketing_leads").insert({
      email: data.email,
      name: data.name ?? null,
      source: data.source ?? "landing_start_now_modal",
      status: "novo",
      metadata: { captured_from: "start_now_modal" },
    });
    if (error) {
      console.error("captureLead insert failed:", error.message);
      return { ok: false as const, error: "Não foi possível salvar seu e-mail agora." };
    }
    return { ok: true as const };
  });
