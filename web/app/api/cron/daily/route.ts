import { NextResponse } from "next/server"

import { dailyCheck, sendFollowedMoves, sendNoteReminders } from "@/lib/alerts"
import { db } from "@/lib/db"
import { fail } from "@/lib/http"
import { pruneEmptyProfiles } from "@/lib/store"
import { sameSecret } from "@/lib/signature"

export const dynamic = "force-dynamic"
export const maxDuration = 300

/** Vercel Cron (vercel.json) calls this once a day with `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  if (!sameSecret(req.headers.get("authorization")?.replace(/^Bearer /, ""), process.env.CRON_SECRET)) return fail(401, "UNAUTHORIZED", "Bad bearer")
  const check = await dailyCheck()
  const moves = await sendFollowedMoves().catch(() => ({ moves: -1, moveMessages: 0 }))
  const reminders = await sendNoteReminders().catch(() => ({ reminders: -1 }))
  const pruned = await pruneEmptyProfiles().catch(() => -1)
  const summary = { ...check, ...moves, ...reminders, prunedEmptyProfiles: pruned }
  await db()`INSERT INTO runs (job, summary) VALUES ('daily', ${JSON.stringify(summary)}::jsonb)`
  return NextResponse.json(summary)
}
