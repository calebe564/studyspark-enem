// Envio de e-mails transacionais via Gmail (connector gateway).
// SOMENTE servidor: usa LOVABLE_API_KEY e GOOGLE_MAIL_API_KEY, que são
// secretos e nunca podem ir para o bundle do navegador.

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";

function b64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function header(v: string): string {
  return /^[\x00-\x7F]*$/.test(v) ? v : `=?UTF-8?B?${b64(v)}?=`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  /** Texto simples (fallback). */
  text: string;
  /** HTML opcional; props já devem vir escapados ou ser escapados aqui. */
  html?: string;
}

export async function sendGmailEmail(opts: SendEmailOptions): Promise<void> {
  const apiKey = process.env.LOVABLE_API_KEY;
  const connectionKey = process.env.GOOGLE_MAIL_API_KEY;
  if (!apiKey || !connectionKey) {
    throw new Error("Gmail connector não configurado (LOVABLE_API_KEY/GOOGLE_MAIL_API_KEY ausentes).");
  }

  const boundary = `provaz_${Date.now().toString(36)}`;
  const parts: string[] = [
    `From: ${header("Provaz Pro")} <provazprosuporte@gmail.com>`,
    `To: ${opts.to}`,
    `Subject: ${header(opts.subject)}`,
    "MIME-Version: 1.0",
  ];

  let body: string;
  if (opts.html) {
    parts.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
    body = [
      "",
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      "",
      opts.text,
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      "",
      opts.html,
      `--${boundary}--`,
    ].join("\r\n");
  } else {
    parts.push('Content-Type: text/plain; charset="UTF-8"');
    body = `\r\n${opts.text}`;
  }

  const raw = b64([...parts, body].join("\r\n"))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const res = await fetch(`${GATEWAY_URL}/users/me/messages/send`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-Connection-Api-Key": connectionKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    console.error(`[gmail] send failed [${res.status}]: ${errorBody}`);
    throw new Error(`Falha ao enviar e-mail [${res.status}]: ${errorBody}`);
  }
}

// ============= Templates (marca PROVAZ) =============

const BRAND = {
  name: "PROVAZ",
  primary: "#6D5DF6",
  accent: "#F97316",
  bg: "#ffffff",
  text: "#1e1b2e",
  muted: "#6b6880",
};

function layout(title: string, contentHtml: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f3fa;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:560px;margin:0 auto;padding:24px;">
    <div style="background:${BRAND.bg};border-radius:16px;padding:32px;border:1px solid #e6e4f2;">
      <div style="font-size:20px;font-weight:bold;color:${BRAND.primary};letter-spacing:1px;margin-bottom:24px;">${BRAND.name}</div>
      <h1 style="font-size:22px;color:${BRAND.text};margin:0 0 16px 0;">${title}</h1>
      ${contentHtml}
    </div>
    <p style="font-size:12px;color:${BRAND.muted};text-align:center;margin-top:16px;">
      Você recebeu este e-mail porque tem uma conta no ${BRAND.name}.
    </p>
  </div>
</body>
</html>`;
}

function p(text: string): string {
  return `<p style="font-size:15px;line-height:1.6;color:${BRAND.text};margin:0 0 12px 0;">${text}</p>`;
}

function cta(url: string, label: string): string {
  return `<div style="margin:24px 0 8px 0;"><a href="${url}" style="display:inline-block;background:${BRAND.primary};color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 28px;border-radius:10px;">${label}</a></div>`;
}

const SITE_URL = "https://provazpro.com";

export function welcomeEmail(name: string): { subject: string; text: string; html: string } {
  const safeName = escapeHtml(name);
  const subject = `Bem-vindo ao ${BRAND.name}!`;
  const text = `Olá, ${name}! Sua conta no ${BRAND.name} foi criada. Comece agora: ${SITE_URL}/dashboard`;
  const html = layout(
    `Bem-vindo, ${safeName}!`,
    p(`Sua conta no <strong>${BRAND.name}</strong> foi criada com sucesso.`) +
      p("Aqui você estuda com estratégia para o ENEM: simulados, trilhas, correção de redação e muito mais.") +
      cta(`${SITE_URL}/dashboard`, "Começar a estudar"),
  );
  return { subject, text, html };
}

export function subscriptionConfirmedEmail(opts: {
  name: string;
  planLabel: string;
  periodEnd: string | null;
}): { subject: string; text: string; html: string } {
  const safeName = escapeHtml(opts.name);
  const safePlan = escapeHtml(opts.planLabel);
  const endLabel = opts.periodEnd
    ? new Date(opts.periodEnd).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })
    : null;
  const subject = `Assinatura confirmada — ${BRAND.name} Premium`;
  const text = `Olá, ${opts.name}! Sua assinatura ${opts.planLabel} foi confirmada.${endLabel ? ` Acesso garantido até ${endLabel}.` : ""} Acesse: ${SITE_URL}/dashboard`;
  const html = layout(
    "Pagamento confirmado!",
    p(`Olá, <strong>${safeName}</strong>! Seu pagamento foi aprovado e o plano <strong>${safePlan}</strong> já está ativo na sua conta.`) +
      (endLabel ? p(`Seu acesso está garantido até <strong>${endLabel}</strong>.`) : "") +
      p("Aproveite os simulados completos, a correção de redação com IA e as trilhas avançadas.") +
      cta(`${SITE_URL}/dashboard`, "Acessar meu painel"),
  );
  return { subject, text, html };
}

export function subscriptionExpiringEmail(opts: {
  name: string;
  daysLeft: number;
  periodEnd: string;
}): { subject: string; text: string; html: string } {
  const safeName = escapeHtml(opts.name);
  const endLabel = new Date(opts.periodEnd).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const subject = `Seu acesso Premium termina em ${opts.daysLeft} dia${opts.daysLeft === 1 ? "" : "s"}`;
  const text = `Olá, ${opts.name}! Sua assinatura foi cancelada e seu acesso Premium termina em ${endLabel}. Renove para não perder o acesso: ${SITE_URL}/pricing`;
  const html = layout(
    "Seu acesso está acabando",
    p(`Olá, <strong>${safeName}</strong>! Sua assinatura foi cancelada e seu acesso Premium termina em <strong>${endLabel}</strong>.`) +
      p("Para continuar com os simulados completos e a correção de redação com IA, renove sua assinatura.") +
      cta(`${SITE_URL}/pricing`, "Renovar assinatura"),
  );
  return { subject, text, html };
}
