import { randomBytes } from "node:crypto"
import { NextResponse } from "next/server"

import { db } from "@/lib/db"
import { fail, fromError, requireProfile } from "@/lib/http"
import { profileView } from "@/lib/store"
import { botUsername } from "@/lib/telegram"

/** A one-time code for t.me/<bot>?start=<code>. Codes older than an hour are refused by the bot. */
export async function POST(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const username = await botUsername()
    if (!username) return fail(503, "NO_BOT", "The Telegram bot is not connected on this deployment yet")
    const code = randomBytes(12).toString("base64url")
    const sql = db()
    await sql`DELETE FROM telegram_links WHERE profile_id = ${id} OR created_at < now() - interval '1 hour'`
    await sql`INSERT INTO telegram_links (code, profile_id) VALUES (${code}, ${id})`
    return NextResponse.json({ url: `https://t.me/${username}?start=${code}`, username })
  } catch (err) {
    return fromError(err)
  }
}

export async function DELETE(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    await db()`DELETE FROM telegram_chats WHERE profile_id = ${id}`
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}
