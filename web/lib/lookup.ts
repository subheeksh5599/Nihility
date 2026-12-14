import "server-only"

import { assetTheses, getAsset, instrumentsByRefs, searchAssets, thesisDetail } from "./centaur/client"
import { rankReasons, trackedBy, type WhyInput } from "./rules"
import { reasonLink, siteUrl } from "./telegram"

/** One ticker to a Centaur asset: the instrument directory, then a fund it tracks, then an exact symbol. */
export async function resolveTicker(ticker: string): Promise<{ assetId: number; via: string | null } | null> {
  const hit = (await instrumentsByRefs([ticker])).find((f) => f.ticker.toUpperCase() === ticker)
  if (hit) return { assetId: hit.assetId, via: null }
  const fund = trackedBy(ticker)
  if (fund) return { assetId: fund.assetId, via: ticker }
  const exact = (await searchAssets(ticker)).find((a) => a.symbol.toUpperCase() === ticker)
  return exact ? { assetId: exact.id, via: null } : null
}

/** Everything the bot says about one ticker, or null when Centaur does not list it. */
export async function whyFor(ticker: string): Promise<WhyInput | null> {
  const found = await resolveTicker(ticker)
  if (!found) return null
  const [asset, list] = await Promise.all([getAsset(found.assetId), assetTheses(found.assetId)])
  if (!asset) return null
  const live = rankReasons(list.theses.filter((t) => !t.end && (t.side === "long" || t.side === "short")))
  const top = live[0] ?? null
  const detail = top ? await thesisDetail(top.id, 50) : null
  return {
    asset: { name: asset.name, symbol: asset.symbol },
    via: found.via,
    thesis: top && { title: top.title, side: top.side, horizon: top.horizon, wrongIf: top.wrongIf, backerCount: top.backerCount },
    onSide: detail ? detail.backers.items.filter((b) => b.holding?.direction === top!.side).length : null,
    seen: detail?.backers.items.length ?? 0,
    liveCount: live.length,
    reasonUrl: top ? reasonLink(top.id) : null,
    assetUrl: `${siteUrl()}/dashboard/asset/${found.assetId}`,
  }
}
