import { NextResponse } from "next/server"

import { searchTraders } from "@/lib/centaur/client"
import { cacheFor, fail, fromError } from "@/lib/http"
import { traderQuery } from "@/lib/rules"
import type { TraderHitView } from "@/lib/view-types"

export async function GET(req: Request) {
  const q = traderQuery(new URL(req.url).searchParams.get("q") ?? "")
  if (!q) return fail(422, "BAD_QUERY", "Type an X handle like @PeterLBrandt, a profile link, or a name")
  try {
    const hits = await searchTraders(q)
    const out: TraderHitView[] = hits.map((h) => ({
      id: h.id,
      name: h.name,
      handle: h.source?.handle ?? null,
      avatarUrl: h.avatarUrl ?? h.source?.avatarUrl ?? null,
      audience: h.source?.audienceCount ?? null,
      platform: h.source?.platform ?? null,
    }))
    return NextResponse.json({ query: q, results: out }, { headers: cacheFor(3600) })
  } catch (err) {
    return fromError(err)
  }
}
