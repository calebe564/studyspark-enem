import Stripe from "stripe";
import { Buffer } from "buffer";

const getEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not configured`);
  return value;
};

export type StripeEnv = "sandbox" | "live";

const GATEWAY_STRIPE_BASE = "https://connector-gateway.lovable.dev/stripe";

export function getConnectionApiKey(env: StripeEnv): string {
  return env === "sandbox"
    ? getEnv("STRIPE_SANDBOX_API_KEY")
    : getEnv("STRIPE_LIVE_API_KEY");
}

export function createStripeClient(env: StripeEnv): Stripe {
  const connectionApiKey = getConnectionApiKey(env);
  const lovableApiKey = getEnv("LOVABLE_API_KEY");

  return new Stripe(connectionApiKey, {
    apiVersion: "2026-03-25.dahlia" as any,
    httpClient: Stripe.createFetchHttpClient(((input: any, init?: RequestInit) => {
      const gatewayUrl = input.toString().replace("https://api.stripe.com", GATEWAY_STRIPE_BASE);
      return fetch(gatewayUrl, {
        ...init,
        headers: {
          ...Object.fromEntries(new Headers(init?.headers).entries()),
          "X-Connection-Api-Key": connectionApiKey,
          "Lovable-API-Key": lovableApiKey,
        },
      });
    }) as typeof fetch),
  });
}

export interface VerifiedStripeEvent {
  id: string;
  type: string;
  livemode?: boolean;
  created?: number;
  data: { object: any };
}

/**
 * Verifica a assinatura do webhook do Stripe (HMAC SHA-256, padrão `t=…,v1=…`).
 * Lança erros tipados:
 *   - `WebhookSignatureError`     → 401 (assinatura inválida / payload adulterado)
 *   - `WebhookConfigurationError` → 500 (segredo do webhook não configurado)
 */
export class WebhookSignatureError extends Error {
  code = "invalid_signature" as const;
}
export class WebhookConfigurationError extends Error {
  code = "missing_secret" as const;
}

export async function verifyWebhook(
  req: Request,
  env: StripeEnv,
): Promise<VerifiedStripeEvent> {
  const signature = req.headers.get("stripe-signature");
  const body = await req.text();

  let secret: string;
  try {
    secret = env === "sandbox"
      ? getEnv("PAYMENTS_SANDBOX_WEBHOOK_SECRET")
      : getEnv("PAYMENTS_LIVE_WEBHOOK_SECRET");
  } catch {
    throw new WebhookConfigurationError(
      `Webhook secret not configured for env=${env}`,
    );
  }

  if (!signature) throw new WebhookSignatureError("Missing stripe-signature header");
  if (!body) throw new WebhookSignatureError("Empty request body");

  let timestamp: string | undefined;
  const v1Signatures: string[] = [];
  for (const part of signature.split(",")) {
    const [key, value] = part.split("=", 2);
    if (key === "t") timestamp = value;
    if (key === "v1") v1Signatures.push(value);
  }
  if (!timestamp || v1Signatures.length === 0) {
    throw new WebhookSignatureError("Invalid signature format");
  }

  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) throw new WebhookSignatureError("Invalid timestamp");
  const age = Math.abs(Date.now() / 1000 - ts);
  if (age > 300) throw new WebhookSignatureError("Webhook timestamp too old");

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  const expected = Buffer.from(new Uint8Array(signed)).toString("hex");

  // Comparação em tempo constante para evitar timing-attacks.
  const expectedBuf = Buffer.from(expected, "hex");
  const matches = v1Signatures.some((sig) => {
    const sigBuf = Buffer.from(sig, "hex");
    if (sigBuf.length !== expectedBuf.length) return false;
    let diff = 0;
    for (let i = 0; i < expectedBuf.length; i++) {
      diff |= expectedBuf[i] ^ sigBuf[i];
    }
    return diff === 0;
  });

  if (!matches) throw new WebhookSignatureError("Invalid webhook signature");

  let parsed: VerifiedStripeEvent;
  try {
    parsed = JSON.parse(body) as VerifiedStripeEvent;
  } catch {
    throw new WebhookSignatureError("Body is not valid JSON");
  }
  if (!parsed?.id || !parsed?.type || !parsed?.data?.object) {
    throw new WebhookSignatureError("Malformed Stripe event payload");
  }
  return parsed;
}
