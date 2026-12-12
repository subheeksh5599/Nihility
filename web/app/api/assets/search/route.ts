import { NextResponse } from "next/server"

import { searchAssets } from "@/lib/centaur/client"
import { cacheFor, fail, fromError } from "@/lib/http"

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? ""
  if (q.length < 1 || q.length > 40) return fail(422, "BAD_QUERY", "Type 1 to 40 characters")
  try {
    const results = await searchAssets(q)
    return NextResponse.json(
      results.map((a) => ({ id: a.id, name: a.name, symbol: a.symbol, logoUrl: a.logoUrl, assetClass: a.resolvedAssetClass ?? a.assetClass })),
      { headers: cacheFor(3600) }
    )
  } catch (err) {
    return fromError(err)
  }
}
