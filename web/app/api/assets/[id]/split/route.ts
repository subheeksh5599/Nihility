import { NextResponse } from "next/server"

import { cacheFor, fail, fromError, intParam } from "@/lib/http"
import { splitForAsset } from "@/lib/reads"

export const maxDuration = 60

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = intParam((await ctx.params).id)
  if (id === null) return fail(422, "BAD_ID", "Asset id must be a number")
  try {
    return NextResponse.json(await splitForAsset(id), { headers: cacheFor(1800) })
  } catch (err) {
    return fromError(err)
  }
}
