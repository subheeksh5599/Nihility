import { NextResponse } from "next/server"

import { assetsByIds, searchAssets } from "@/lib/centaur/client"
import { cacheFor, fail, fromError } from "@/lib/http"
import { trackedBy } from "@/lib/rules"

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? ""
  if (q.length < 1 || q.length > 40) return fail(422, "BAD_QUERY", "Type 1 to 40 characters")
  try {
    const tr = trackedBy(q)
    const [results, tracked] = await Promise.all([searchAssets(q), tr ? assetsByIds([tr.assetId]) : Promise.resolve([])])
    // a fund ticker (VOO) leads with the asset it tracks (S&P 500), labelled so
    const merged = [...tracked.map((a) => ({ a, via: q.toUpperCase() })), ...results.filter((r) => !tracked.some((t) => t.id === r.id)).map((a) => ({ a, via: null }))]
    return NextResponse.json(
      merged.map(({ a, via }) => ({ id: a.id, name: a.name, symbol: a.symbol, logoUrl: a.logoUrl, assetClass: a.resolvedAssetClass ?? a.assetClass, via })),
      { headers: cacheFor(3600) }
    )
  } catch (err) {
    return fromError(err)
  }
}
