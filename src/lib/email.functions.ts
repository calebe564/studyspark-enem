import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Envia o e-mail de boas-vindas uma única vez por usuário.
 * Chamado pelo cliente logo após o cadastro com sessão ativa.
 * Idempotente: registra em email_log e ignora envios repetidos.
 */
export const sendWelcomeEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId, supabase } = context;

    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", userId)
      .maybeSingle();

    const email = context.claims?.email as string | undefined;
    if (!email) return { sent: false, reason: "no_email" };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Idempotência: se já existe registro, não reenvia.
    const { error: insertError } = await supabaseAdmin.from("email_log").insert({
      user_id: userId,
      email_type: "welcome",
      ref: "",
    });
    if (insertError) {
      if ((insertError as { code?: string }).code === "23505") return { sent: false, reason: "already_sent" };
      throw new Error(`email_log insert failed: ${insertError.message}`);
    }

    const name =
      (profile?.display_name as string | null) ??
      (context.claims?.user_metadata as { display_name?: string } | undefined)?.display_name ??
      email.split("@")[0];

    const { sendGmailEmail, welcomeEmail } = await import("@/lib/gmail.server");
    const tpl = welcomeEmail(name);
    await sendGmailEmail({ to: email, subject: tpl.subject, text: tpl.text, html: tpl.html });
    return { sent: true };
  });
