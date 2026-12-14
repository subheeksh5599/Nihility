import { NextResponse } from "next/server"

import { sendRoundups } from "@/lib/alerts"
import { db } from "@/lib/db"
import { fail } from "@/lib/http"
import { sameSecret } from "@/lib/signature"

export const dynamic = "force-dynamic"
export const maxDuration = 120

/** Called every hour (24 daily Vercel crons, with a GitHub Actions schedule as backup); sends each holder's round-up once their own hour has come. */
export async function GET(req: Request) {
  if (!sameSecret(req.headers.get("authorization")?.replace(/^Bearer /, ""), process.env.CRON_SECRET)) return fail(401, "UNAUTHORIZED", "Bad bearer")
  const summary = await sendRoundups()
  if (summary.roundups || summary.roundupFailed) await db()`INSERT INTO runs (job, summary) VALUES ('hourly', ${JSON.stringify(summary)}::jsonb)`
  return NextResponse.json(summary)
}
