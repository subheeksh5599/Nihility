import { NextResponse } from "next/server"

import { db } from "@/lib/db"
import { EmailError, emailReady, sendEmail } from "@/lib/email"
import { fail, fromError, requireProfile } from "@/lib/http"
import { emailFor } from "@/lib/store"
import { siteUrl } from "@/lib/telegram"

/** One test email to the confirmed address, at most one a minute. */
export async function POST(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    if (!emailReady()) return fail(503, "NO_EMAIL", "Email alerts are not set up on this server yet")
    const em = await emailFor(id)
    if (!em?.confirmed_at) return fail(409, "NOT_CONFIRMED", "Confirm your address first")
    const sql = db()
    const recent = await sql`SELECT count(*)::int AS n FROM notifications WHERE profile_id = ${id} AND event_id LIKE 'etest:%' AND sent_at > now() - interval '1 minute'`
    if (recent[0].n > 0) return fail(429, "SLOW_DOWN", "One test email a minute")
    const n = await sql`SELECT count(*)::int AS n FROM adoptions WHERE profile_id = ${id}`
    await sendEmail({
      to: String(em.email),
      subject: "Test from Nihility",
      html: `<b>Delivery works.</b><br><br>You follow ${n[0].n} reason${n[0].n === 1 ? "" : "s"}; you will hear here when one ends or reads live again.<br><br><a href="${siteUrl()}/dashboard/alerts">Alert settings</a>`,
      text: `Delivery works. You follow ${n[0].n} reason(s).`,
      unsubToken: String(em.unsub_token),
    })
    await sql`INSERT INTO notifications (event_id, profile_id, ok) VALUES (${`etest:${Date.now()}`}, ${id}, true)`
    return NextResponse.json({ ok: true })
  } catch (err) {
    if (err instanceof EmailError) return fail(502, "EMAIL_SEND", `The email service refused: ${err.message}`)
    return fromError(err)
  }
}
