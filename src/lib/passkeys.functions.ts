import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { getRequestHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const RP_NAME = "Bom Estudo";

function getRpId(): string {
  const host = getRequestHeader("host") || "";
  return host.split(":")[0] || "localhost";
}
function getOrigin(): string {
  const proto = getRequestHeader("x-forwarded-proto") || "https";
  const host = getRequestHeader("host") || "localhost";
  return `${proto}://${host}`;
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

// ---------- REGISTRATION (logged-in user adds a passkey) ----------
export const beginRegisterPasskey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const userId = context.userId;
    const email = context.claims?.email ?? "user@bomestudo";

    const { data: existing } = await db
      .from("webauthn_credentials")
      .select("credential_id, transports")
      .eq("user_id", userId);

    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: getRpId(),
      userID: new TextEncoder().encode(userId),
      userName: email,
      userDisplayName: email,
      attestationType: "none",
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "preferred",
      },
      excludeCredentials: (existing ?? []).map((c) => ({
        id: c.credential_id,
        transports: (c.transports ?? []) as AuthenticatorTransport[],
      })),
    });

    await db.from("webauthn_challenges").insert({
      challenge: options.challenge,
      user_id: userId,
      kind: "registration",
    });

    return options;
  });

export const finishRegisterPasskey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { response: any; label?: string }) => data)
  .handler(async ({ data, context }) => {
    const db = await admin();
    const userId = context.userId;

    const challenge = data.response?.response?.clientDataJSON
      ? JSON.parse(atob(data.response.response.clientDataJSON.replace(/-/g, "+").replace(/_/g, "/"))).challenge
      : null;
    if (!challenge) throw new Error("Invalid response");

    const { data: chal } = await db
      .from("webauthn_challenges")
      .select("*")
      .eq("challenge", challenge)
      .eq("kind", "registration")
      .eq("user_id", userId)
      .maybeSingle();
    if (!chal) throw new Error("Challenge not found");

    const verification = await verifyRegistrationResponse({
      response: data.response,
      expectedChallenge: challenge,
      expectedOrigin: getOrigin(),
      expectedRPID: getRpId(),
      requireUserVerification: false,
    });

    if (!verification.verified || !verification.registrationInfo) {
      throw new Error("Verification failed");
    }

    const { credential } = verification.registrationInfo;

    await db.from("webauthn_credentials").insert({
      user_id: userId,
      credential_id: credential.id,
      public_key: Buffer.from(credential.publicKey).toString("base64"),
      counter: credential.counter,
      transports: credential.transports ?? null,
      device_label: data.label ?? "Passkey",
    });

    await db.from("webauthn_challenges").delete().eq("challenge", challenge);

    return { success: true };
  });

// ---------- AUTHENTICATION (anyone with a passkey) ----------
export const beginLoginPasskey = createServerFn({ method: "POST" })
  .inputValidator((d: { email?: string }) => d)
  .handler(async ({ data }) => {
    const db = await admin();
    const email = (data.email ?? "").toLowerCase().trim();

    let allowCredentials: { id: string; transports?: AuthenticatorTransport[] }[] = [];
    let userId: string | null = null;

    if (email) {
      const { data: list } = await db.auth.admin.listUsers();
      const user = list?.users?.find((u: any) => (u.email ?? "").toLowerCase() === email);
      if (user) {
        userId = user.id;
        const { data: creds } = await db
          .from("webauthn_credentials")
          .select("credential_id, transports")
          .eq("user_id", user.id);
        allowCredentials = (creds ?? []).map((c) => ({
          id: c.credential_id,
          transports: (c.transports ?? undefined) as AuthenticatorTransport[] | undefined,
        }));
      }
    }

    const options = await generateAuthenticationOptions({
      rpID: getRpId(),
      userVerification: "preferred",
      allowCredentials,
    });

    await db.from("webauthn_challenges").insert({
      challenge: options.challenge,
      email: email || null,
      user_id: userId,
      kind: "authentication",
    });

    return options;
  });

export const finishLoginPasskey = createServerFn({ method: "POST" })
  .inputValidator((d: { response: any }) => d)
  .handler(async ({ data }) => {
    const db = await admin();

    const challenge = data.response?.response?.clientDataJSON
      ? JSON.parse(atob(data.response.response.clientDataJSON.replace(/-/g, "+").replace(/_/g, "/"))).challenge
      : null;
    if (!challenge) throw new Error("Invalid response");

    const { data: chal } = await db
      .from("webauthn_challenges")
      .select("*")
      .eq("challenge", challenge)
      .eq("kind", "authentication")
      .maybeSingle();
    if (!chal) throw new Error("Challenge not found");

    const credentialId: string = data.response.id;
    const { data: cred } = await db
      .from("webauthn_credentials")
      .select("*")
      .eq("credential_id", credentialId)
      .maybeSingle();
    if (!cred) throw new Error("Passkey not registered");

    const verification = await verifyAuthenticationResponse({
      response: data.response,
      expectedChallenge: challenge,
      expectedOrigin: getOrigin(),
      expectedRPID: getRpId(),
      credential: {
        id: cred.credential_id,
        publicKey: new Uint8Array(Buffer.from(cred.public_key, "base64")),
        counter: Number(cred.counter),
        transports: (cred.transports ?? undefined) as AuthenticatorTransport[] | undefined,
      },
      requireUserVerification: false,
    });

    if (!verification.verified) throw new Error("Verification failed");

    await db
      .from("webauthn_credentials")
      .update({
        counter: verification.authenticationInfo.newCounter,
        last_used_at: new Date().toISOString(),
      })
      .eq("credential_id", credentialId);

    await db.from("webauthn_challenges").delete().eq("challenge", challenge);

    // Issue a magic-link-style session via generateLink → token to set on client
    const { data: userRow } = await db.auth.admin.getUserById(cred.user_id);
    const email = userRow?.user?.email;
    if (!email) throw new Error("User has no email");

    const { data: link, error: linkErr } = await db.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    if (linkErr || !link?.properties) throw new Error("Could not issue session");

    return {
      success: true,
      // Hashed OTP that the client exchanges for a session via verifyOtp
      email,
      tokenHash: link.properties.hashed_token,
    };
  });

// ---------- LIST / DELETE ----------
export const listMyPasskeys = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("webauthn_credentials")
      .select("id, device_label, created_at, last_used_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    return { passkeys: data ?? [] };
  });

export const deletePasskey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("webauthn_credentials")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw error;
    return { success: true };
  });
