import { NextResponse } from "next/server"

import { cacheFor, fail, fromError, intParam } from "@/lib/http"
import { traderView } from "@/lib/reads"

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = intParam((await ctx.params).id)
  if (id === null) return fail(422, "BAD_ID", "Trader id must be a number")
  try {
    const v = await traderView(id)
    if (!v) return fail(404, "NOT_FOUND", "No trader with that id")
    return NextResponse.json(v, { headers: cacheFor(900) })
  } catch (err) {
    return fromError(err)
  }
}
