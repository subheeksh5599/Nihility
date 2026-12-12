import { NextResponse } from "next/server"

import { dailyCheck, sendDigests } from "@/lib/alerts"
import { db } from "@/lib/db"
import { fail } from "@/lib/http"
import { sameSecret } from "@/lib/signature"

export const dynamic = "force-dynamic"
export const maxDuration = 300

/** Vercel Cron (vercel.json) calls this once a day with `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  if (!sameSecret(req.headers.get("authorization")?.replace(/^Bearer /, ""), process.env.CRON_SECRET)) return fail(401, "UNAUTHORIZED", "Bad bearer")
  const check = await dailyCheck()
  const digest = await sendDigests()
  const summary = { ...check, ...digest }
  await db()`INSERT INTO runs (job, summary) VALUES ('daily', ${JSON.stringify(summary)}::jsonb)`
  return NextResponse.json(summary)
}
