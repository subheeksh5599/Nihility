import { NextResponse } from "next/server"

import { db } from "@/lib/db"
import { fail, fromError, intParam } from "@/lib/http"

export const dynamic = "force-dynamic"

/** Daily snapshots of a followed reason (backers, weight, state), oldest first. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = intParam((await ctx.params).id)
  if (id === null) return fail(422, "BAD_ID", "Reason id must be a number")
  try {
    const rows = await db()`SELECT day::text AS day, state, status, importance, backer_count, holders_on_side FROM snapshots WHERE thesis_id = ${id} ORDER BY day LIMIT 400`
    return NextResponse.json(
      rows.map((r) => ({ day: String(r.day instanceof Date ? r.day.toISOString().slice(0, 10) : r.day).slice(0, 10), state: r.state, status: r.status, importance: Number(r.importance), backers: Number(r.backer_count), holding: r.holders_on_side == null ? null : Number(r.holders_on_side) })),
      { headers: { "cache-control": "public, s-maxage=600" } }
    )
  } catch (err) {
    return fromError(err)
  }
}
