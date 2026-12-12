import { NextResponse } from "next/server"

import { cacheFor, fail, fromError } from "@/lib/http"
import { explore, moving } from "@/lib/reads"

const CLASSES = new Set(["crypto", "stocks", "indices", "commodities", "fx"])

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  if (q.get("state") === "moving") {
    try {
      return NextResponse.json(await moving(), { headers: cacheFor(1800) })
    } catch (err) {
      return fromError(err)
    }
  }
  const state = q.get("state") === "ended" ? "ended" : "live"
  const cls = q.get("class") ?? undefined
  if (cls && !CLASSES.has(cls)) return fail(422, "BAD_CLASS", "class is one of crypto, stocks, indices, commodities, fx")
  try {
    return NextResponse.json(await explore(state, cls), { headers: cacheFor(1800) })
  } catch (err) {
    return fromError(err)
  }
}
