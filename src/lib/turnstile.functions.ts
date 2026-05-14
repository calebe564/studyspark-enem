import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const getTurnstileSiteKey = createServerFn({ method: "GET" }).handler(async () => {
  return { siteKey: process.env.TURNSTILE_SITE_KEY ?? "" };
});

const VerifyInput = z.object({
  token: z.string().min(1).max(2048),
  // Optional audit context — used to record the attempt for brute-force review.
  context: z.enum(["admin_login", "auth_signup", "auth_signin", "other"]).optional(),
  email: z.string().email().max(255).optional(),
});

function getClientIp(headers: Headers): string | null {
  const cf = headers.get("cf-connecting-ip");
  if (cf) return cf;
  const xff = headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() ?? null;
  return headers.get("x-real-ip");
}

async function recordAttempt(opts: {
  status: "success" | "fail";
  reason: string;
  context?: string;
  email?: string;
  ip: string | null;
  userAgent: string | null;
}) {
  try {
    await supabaseAdmin.from("admin_access_logs").insert({
      action: `turnstile_${opts.reason}`,
      status: opts.status,
      email: opts.email ?? null,
      ip_address: opts.ip,
      user_agent: opts.userAgent,
      metadata: { context: opts.context ?? "other", reason: opts.reason } as never,
    });
  } catch (err) {
    console.error("Failed to record Turnstile attempt:", err);
  }
}

export const verifyTurnstileToken = createServerFn({ method: "POST" })
  .inputValidator((input) => VerifyInput.parse(input))
  .handler(async ({ data }) => {
    const request = getRequest();
    const headers = request?.headers ?? new Headers();
    const ip = getClientIp(headers);
    const userAgent = headers.get("user-agent");

    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (!secret) {
      console.error("TURNSTILE_SECRET_KEY is not configured");
      await recordAttempt({
        status: "fail",
        reason: "not_configured",
        context: data.context,
        email: data.email,
        ip,
        userAgent,
      });
      return { success: false, error: "captcha_not_configured" as const };
    }

    try {
      const body = new URLSearchParams();
      body.set("secret", secret);
      body.set("response", data.token);
      if (ip) body.set("remoteip", ip);

      const res = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        { method: "POST", body },
      );
      const json = (await res.json()) as { success: boolean; "error-codes"?: string[] };

      if (!json.success) {
        await recordAttempt({
          status: "fail",
          reason: "captcha_failed",
          context: data.context,
          email: data.email,
          ip,
          userAgent,
        });
        return { success: false, error: "captcha_failed" as const };
      }

      await recordAttempt({
        status: "success",
        reason: "captcha_passed",
        context: data.context,
        email: data.email,
        ip,
        userAgent,
      });
      return { success: true as const };
    } catch (e) {
      console.error("Turnstile verification request failed:", e);
      await recordAttempt({
        status: "fail",
        reason: "captcha_unreachable",
        context: data.context,
        email: data.email,
        ip,
        userAgent,
      });
      return { success: false, error: "captcha_unreachable" as const };
    }
  });
