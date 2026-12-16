import { NextResponse } from "next/server"

import { cacheFor, fail, fromError, intParam } from "@/lib/http"
import { traderReasons } from "@/lib/reads"

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = intParam((await ctx.params).id)
  if (id === null) return fail(422, "BAD_ID", "Trader id must be a number")
  try {
    // an hour at the edge: one scan costs up to ~130 Centaur reads, and reasons change once a day
    const v = await traderReasons(id)
    // a scan Centaur only partly answered is not cached at the edge, so the next visit tries again
    return NextResponse.json(v, { headers: v.unread ? { "cache-control": "no-store" } : cacheFor(3600) })
  } catch (err) {
    return fromError(err)
  }
}
