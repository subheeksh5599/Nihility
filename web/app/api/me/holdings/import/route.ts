import { NextResponse } from "next/server"

import { assetsByIds, instrumentsByRefs, searchAssets } from "@/lib/centaur/client"
import { fail, fromError, readJson, requireProfile } from "@/lib/http"
import { parseTickers, trackedBy } from "@/lib/rules"
import { addHolding, profileView } from "@/lib/store"

const MAX_HOLDINGS = 30

/** Paste a list of tickers or a broker CSV; each ticker is matched to a Centaur asset or reported back. */
export async function POST(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const body = await readJson<{ text?: unknown }>(req, 64 * 1024)
    if (body instanceof NextResponse) return body
    if (typeof body.text !== "string" || !body.text.trim()) return fail(422, "EMPTY", "Paste at least one ticker")
    const tickers = parseTickers(body.text)
    if (!tickers.length) return fail(422, "NO_TICKERS", "No tickers found in that text")

    const found = await instrumentsByRefs(tickers)
    const byTicker = new Map<string, number>()
    const viaFund: string[] = []
    for (const f of found) if (!byTicker.has(f.ticker.toUpperCase())) byTicker.set(f.ticker.toUpperCase(), f.assetId)
    // a fund or quote symbol that tracks a listed asset: VOO follows the S&P 500
    for (const t of tickers.filter((t) => !byTicker.has(t))) {
      const tr = trackedBy(t)
      if (tr) {
        byTicker.set(t, tr.assetId)
        viaFund.push(`${t} as the ${tr.tracks}`)
      }
    }
    // anything the instrument directory missed: an exact symbol match in asset search
    for (const t of tickers.filter((t) => !byTicker.has(t))) {
      const hit = (await searchAssets(t)).find((a) => a.symbol.toUpperCase() === t)
      if (hit) byTicker.set(t, hit.id)
    }
    const current = await profileView(id)
    const room = MAX_HOLDINGS - current.holdings.length
    const ids = [...new Set([...byTicker.values()])].filter((a) => !current.holdings.some((h) => h.assetId === a)).slice(0, Math.max(room, 0))
    const assets = await assetsByIds(ids)
    for (const a of assets) await addHolding(id, { assetId: a.id, symbol: a.symbol, name: a.name, logoUrl: a.logoUrl })
    return NextResponse.json({
      profile: await profileView(id),
      added: assets.map((a) => a.symbol),
      unmatched: tickers.filter((t) => !byTicker.has(t)),
      viaFund,
      skipped: room <= 0 ? "You already have the maximum of 30 holdings" : null,
    })
  } catch (err) {
    return fromError(err)
  }
}
