import { NextResponse } from "next/server"

import { cacheFor, fail, fromError } from "@/lib/http"
import { DEFAULT_SCOREBOARD_ASSETS, scoreboard } from "@/lib/reads"

export const maxDuration = 60

/** `?assets=1,822` (up to 10); without it, a default set of widely held assets. */
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("assets")
  const ids = raw ? raw.split(",").filter(Boolean).map(Number) : DEFAULT_SCOREBOARD_ASSETS
  if (!ids.length || ids.some((n) => !Number.isInteger(n) || n <= 0) || ids.length > 10) return fail(422, "BAD_ASSETS", "assets must be 1 to 10 numeric ids")
  try {
    return NextResponse.json(await scoreboard(ids), { headers: cacheFor(1800) })
  } catch (err) {
    return fromError(err)
  }
}
