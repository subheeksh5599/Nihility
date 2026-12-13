import "server-only"

import { siteUrl } from "./telegram"

/**
 * Email through Brevo's transactional API. Brevo sends to any recipient from a verified single
 * sender (no domain of our own needed); for a free-mail sender it shows the From address on a
 * brevosend.com domain, so replies are routed to EMAIL_FROM through Reply-To.
 */
const API = "https://api.brevo.com/v3/smtp/email"

export class EmailError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

export function emailReady(): boolean {
  return Boolean(process.env.BREVO_API_KEY?.trim() && process.env.EMAIL_FROM?.trim())
}

export function isEmail(v: unknown): v is string {
  return typeof v === "string" && v.length <= 254 && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[A-Za-z]{2,}$/.test(v)
}

/** Telegram's small HTML (b, i, a, newlines) as an email body, plus the same as plain text. */
export function fromTelegramHtml(html: string): { html: string; text: string } {
  const body = html.replace(/\n/g, "<br>\n")
  const text = html
    .replace(/<a href="([^"]+)">([^<]*)<\/a>/g, "$2 ($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
  return { html: body, text }
}

export function unsubscribeUrl(token: string) {
  return `${siteUrl()}/email/unsubscribe?u=${encodeURIComponent(token)}`
}

/** The full email page around a body; the footer always carries settings and a one-click unsubscribe. */
export function wrap(bodyHtml: string, unsubToken: string | null): string {
  const foot = [
    `<a href="${siteUrl()}/dashboard/alerts" style="color:#6b6b76">Alert settings</a>`,
    unsubToken ? `<a href="${unsubscribeUrl(unsubToken)}" style="color:#6b6b76">Stop these emails</a>` : "",
  ]
    .filter(Boolean)
    .join(" &middot; ")
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f6f6f7;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#16161d">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;padding:24px;font-size:15px;line-height:1.55">
<div style="font-weight:600;letter-spacing:-0.01em;margin-bottom:16px">Nihility</div>
${bodyHtml}
</div>
<div style="max-width:560px;margin:12px auto 0;font-size:12px;color:#6b6b76;text-align:center">${foot}</div>
</body></html>`
}

export async function sendEmail(m: { to: string; subject: string; html: string; text: string; unsubToken?: string | null }) {
  const key = process.env.BREVO_API_KEY?.trim()
  const from = process.env.EMAIL_FROM?.trim()
  if (!key || !from) throw new EmailError(503, "Email is not set up on this server")
  const headers: Record<string, string> = {}
  if (m.unsubToken) {
    headers["List-Unsubscribe"] = `<${siteUrl()}/api/email/unsubscribe?u=${encodeURIComponent(m.unsubToken)}>`
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
  }
  const res = await fetch(API, {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Nihility", email: from },
      replyTo: { email: from },
      to: [{ email: m.to }],
      subject: m.subject,
      htmlContent: wrap(m.html, m.unsubToken ?? null),
      textContent: `${m.text}\n\n--\nAlert settings: ${siteUrl()}/dashboard/alerts${m.unsubToken ? `\nStop these emails: ${unsubscribeUrl(m.unsubToken)}` : ""}`,
      // Brevo refuses an empty headers object ("headers is blank"), so send it only when it has entries
      ...(Object.keys(headers).length ? { headers } : {}),
    }),
    cache: "no-store",
  })
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { message?: string; code?: string }
    throw new EmailError(res.status, j.message ?? `Brevo answered ${res.status}`)
  }
  return (await res.json().catch(() => ({}))) as { messageId?: string }
}
