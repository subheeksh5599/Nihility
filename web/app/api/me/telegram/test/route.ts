import { NextResponse } from "next/server"

import { db } from "@/lib/db"
import { fail, fromError, requireProfile } from "@/lib/http"
import { sendMessage, siteUrl, TelegramError } from "@/lib/telegram"

/** Sends one test message to the chat linked to this key, so a visitor can see delivery works. */
export async function POST(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const sql = db()
    const chat = await sql`SELECT chat_id FROM telegram_chats WHERE profile_id = ${id}`
    if (!chat.length) return fail(409, "NOT_LINKED", "Connect Telegram first")
    const recent = await sql`SELECT count(*)::int AS n FROM notifications WHERE profile_id = ${id} AND event_id LIKE 'test:%' AND sent_at > now() - interval '1 minute'`
    if (recent[0].n > 0) return fail(429, "SLOW_DOWN", "One test message a minute")
    const n = await sql`SELECT count(*)::int AS n FROM adoptions WHERE profile_id = ${id}`
    await sendMessage(
      String(chat[0].chat_id),
      `<b>Test from Nihility</b>\n\nDelivery works. You follow ${n[0].n} reason${n[0].n === 1 ? "" : "s"}; you will hear here when one ends or reads live again.\n\n<a href="${siteUrl()}/dashboard/alerts">Alerts</a>`
    )
    await sql`INSERT INTO notifications (event_id, profile_id, ok) VALUES (${`test:${Date.now()}`}, ${id}, true)`
    return NextResponse.json({ ok: true })
  } catch (err) {
    if (err instanceof TelegramError) return fail(502, "TELEGRAM", (err as Error).message)
    return fromError(err)
  }
}
