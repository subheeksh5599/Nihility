import { NextResponse } from "next/server"

import { confirmEmail } from "@/lib/store"

export const dynamic = "force-dynamic"

/** The link in the confirmation email. Lands on the Alerts page with the outcome in the query. */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const t = url.searchParams.get("t") ?? ""
  let outcome = "invalid"
  if (/^[A-Za-z0-9_-]{43}$/.test(t)) {
    try {
      outcome = (await confirmEmail(t)) ? "confirmed" : "invalid"
    } catch {
      outcome = "error"
    }
  }
  return NextResponse.redirect(new URL(`/dashboard/alerts?email=${outcome}`, url.origin), 303)
}
