import "server-only"

import { EmailError, emailReady, fromTelegramHtml, sendEmail } from "./email"
import { botToken, sendMessage } from "./telegram"

/** Where one profile hears from Nihility: a linked Telegram chat, a confirmed email, or both. */
export interface Channels {
  chat_id?: unknown
  email?: unknown
  unsub_token?: unknown
}

export function hasChannel(r: Channels) {
  return Boolean((r.chat_id && botToken()) || (r.email && emailReady()))
}

/**
 * Send one message on every channel the profile has. The Telegram HTML is the source; email gets it
 * wrapped with a subject. Succeeds when any channel delivered; the errors of the others come back.
 */
export async function deliver(r: Channels, msg: { subject: string; html: string }): Promise<{ ok: boolean; errors: string[] }> {
  const errors: string[] = []
  let ok = false
  if (r.chat_id) {
    if (!botToken()) errors.push("telegram: bot token not set")
    else
      try {
        await sendMessage(String(r.chat_id), msg.html)
        ok = true
      } catch (err) {
        errors.push(`telegram: ${(err as Error).message}`)
      }
  }
  if (r.email) {
    if (!emailReady()) errors.push("email: not set up")
    else
      try {
        const { html, text } = fromTelegramHtml(msg.html)
        await sendEmail({ to: String(r.email), subject: msg.subject, html, text, unsubToken: (r.unsub_token as string) ?? null })
        ok = true
      } catch (err) {
        errors.push(`email: ${err instanceof EmailError ? `${err.status} ` : ""}${(err as Error).message}`)
      }
  }
  if (!r.chat_id && !r.email) errors.push("no channel")
  return { ok, errors }
}
