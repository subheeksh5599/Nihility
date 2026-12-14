import { NextResponse } from "next/server"

import { newKey } from "@/lib/db"
import { emailReady, EmailError, isEmail, sendEmail } from "@/lib/email"
import { fail, fromError, readJson, requireProfile } from "@/lib/http"
import { lastConfirmSent, profileView, removeEmail, setEmail } from "@/lib/store"
import { siteUrl } from "@/lib/telegram"

const RESEND_AFTER_S = 60

/** Set the address for email alerts. A confirmation link is mailed; nothing else is sent until it is opened. */
export async function PUT(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    if (!emailReady()) return fail(503, "NO_EMAIL", "Email alerts are not set up on this server yet")
    const b = await readJson<{ email?: unknown }>(req)
    if (b instanceof NextResponse) return b
    const email = typeof b.email === "string" ? b.email.trim() : ""
    if (!isEmail(email)) return fail(422, "BAD_EMAIL", "That does not look like an email address")
    const since = await lastConfirmSent(id)
    if (since != null && since < RESEND_AFTER_S) return fail(429, "SLOW_DOWN", `Wait ${RESEND_AFTER_S - since} s before asking for another link`)
    const confirm = newKey()
    const r = await setEmail(id, email, confirm, newKey())
    if (!r.already) {
      const link = `${siteUrl()}/api/email/confirm?t=${confirm}`
      await sendEmail({
        to: email,
        subject: "Confirm your Nihility alerts",
        html: `<b>Confirm this address</b><br><br>Open the link to get Nihility alerts here: when a reason you hold ends or reads live again, backers leaving, moves by traders you follow, reminders and your digest.<br><br><a href="${link}">Confirm and turn on email alerts</a><br><br>The link works for 7 days. If you did not ask for this, ignore it and nothing more is sent.`,
        text: `Confirm this address for Nihility alerts:\n${link}\n\nThe link works for 7 days. If you did not ask for this, ignore it and nothing more is sent.`,
      })
    }
    return NextResponse.json(await profileView(id))
  } catch (err) {
    if (err instanceof EmailError) return fail(502, "EMAIL_SEND", `The email service refused: ${err.message}`)
    return fromError(err)
  }
}

export async function DELETE(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    await removeEmail(id)
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}
