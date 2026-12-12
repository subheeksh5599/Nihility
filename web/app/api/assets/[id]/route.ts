import { NextResponse } from "next/server"

import { cacheFor, fail, fromError, intParam } from "@/lib/http"
import { assetView } from "@/lib/reads"

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = intParam((await ctx.params).id)
  if (id === null) return fail(422, "BAD_ID", "Asset id must be a number")
  try {
    const view = await assetView(id)
    if (!view) return fail(404, "NOT_FOUND", "No asset with that id")
    return NextResponse.json(view, { headers: cacheFor(600) })
  } catch (err) {
    return fromError(err)
  }
}
