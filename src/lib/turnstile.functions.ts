import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getTurnstileSiteKey = createServerFn({ method: "GET" }).handler(async () => {
  return { siteKey: process.env.TURNSTILE_SITE_KEY ?? "" };
});

export const verifyTurnstileToken = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ token: z.string().min(1).max(2048) }).parse(input),
  )
  .handler(async ({ data }) => {
    const secret = process.env.TURNSTILE_SECRET_KEY;
    if (!secret) {
      console.error("TURNSTILE_SECRET_KEY is not configured");
      return { success: false, error: "captcha_not_configured" as const };
    }

    try {
      const body = new URLSearchParams();
      body.set("secret", secret);
      body.set("response", data.token);

      const res = await fetch(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        { method: "POST", body },
      );
      const json = (await res.json()) as { success: boolean; "error-codes"?: string[] };
      if (!json.success) {
        return { success: false, error: "captcha_failed" as const };
      }
      return { success: true as const };
    } catch (e) {
      console.error("Turnstile verification request failed:", e);
      return { success: false, error: "captcha_unreachable" as const };
    }
  });
