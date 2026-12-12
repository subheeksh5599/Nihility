import "server-only"

import { tgEscape } from "./rules"

const API = "https://api.telegram.org"

export function botToken(): string | null {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || null
}

export class TelegramError extends Error {
  constructor(
    public code: number,
    message: string
  ) {
    super(message)
  }
}

export async function tg<T = unknown>(method: string, body: Record<string, unknown>): Promise<T> {
  const token = botToken()
  if (!token) throw new TelegramError(503, "TELEGRAM_BOT_TOKEN is not set on this server")
  const res = await fetch(`${API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  })
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: T; description?: string; error_code?: number }
  if (!json.ok) throw new TelegramError(json.error_code ?? res.status, json.description ?? `Telegram answered ${res.status}`)
  return json.result as T
}

export function sendMessage(chatId: number | string, html: string) {
  return tg("sendMessage", { chat_id: chatId, text: html, parse_mode: "HTML", link_preview_options: { is_disabled: true } })
}

let cachedUsername: string | null = null

/** The bot's @username, read once per instance from getMe. */
export async function botUsername(): Promise<string | null> {
  if (cachedUsername) return cachedUsername
  if (!botToken()) return null
  try {
    const me = await tg<{ username: string }>("getMe", {})
    cachedUsername = me.username
    return cachedUsername
  } catch {
    return null
  }
}

export function siteUrl(): string {
  const explicit = process.env.NIHILITY_SITE_URL?.replace(/\/$/, "")
  if (explicit) return explicit
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (prod) return `https://${prod}`
  return "http://localhost:3000"
}

export function reasonLink(thesisId: number): string {
  return `${siteUrl()}/dashboard/reason/${thesisId}`
}

export function esc(s: string | null | undefined): string {
  return tgEscape(s ?? "")
}
