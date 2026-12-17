import "server-only"

import { assetsByIds, assetTheses, getAsset, openPositions, positioning, thesisDetail, topTheses, traderOpenPositions, traderRecentEvents, traderStats, traderViews, trending } from "./centaur/client"
import type { Thesis } from "./centaur/types"
import { liveCountingBySide, pickScanAssets, priceSummary, SCOREBOARD_MIN_SAMPLE, stillHoldingSplit, tallyScoreboard, traderReasonSummary, voicesPerMonth, type TraderReasonRow } from "./rules"
import type { AssetView, BackerRow, ReasonView, SplitRow } from "./view-types"

export async function assetView(assetId: number): Promise<AssetView | null> {
  const [asset, live, ended, pos, open] = await Promise.all([
    getAsset(assetId),
    assetTheses(assetId),
    assetTheses(assetId, true),
    positioning([assetId]).catch(() => []),
    openPositions(assetId).catch(() => []),
  ])
  if (!asset) return null
  return {
    asset,
    price: open.length ? priceSummary(open) : null,
    positioning: pos[0] ?? null,
    live: live.theses ?? [],
    ended: (ended.theses ?? []).sort((a, b) => (b.end?.at ?? "").localeCompare(a.end?.at ?? "")),
    asOfDay: live.generation?.asOfDay ?? null,
  }
}

/** Live theses on an asset with their backer lists, used for the still-holding split. */
async function liveCounting(assetId: number) {
  const live = await assetTheses(assetId)
  const details = await Promise.all(
    (live.theses ?? []).filter((t) => t.side === "long" || t.side === "short").map((t) => thesisDetail(t.id).then((d) => ({ side: t.side, backers: d.backers.items })))
  )
  return liveCountingBySide(details)
}

export async function splitForAsset(assetId: number): Promise<SplitRow[]> {
  const ended = await assetTheses(assetId, true)
  const invalidated = (ended.theses ?? []).filter((t) => t.end?.reason === "invalidated" && (t.side === "long" || t.side === "short"))
  if (!invalidated.length) return []
  const counting = await liveCounting(assetId)
  const rows = await Promise.all(
    invalidated.map(async (t) => {
      const d = await thesisDetail(t.id)
      const split = stillHoldingSplit(t.side, d.backers.items, counting[t.side as "long" | "short"])
      return { thesisId: t.id, title: t.title, side: t.side, endedAt: t.end?.at ?? null, ...split }
    })
  )
  return rows.sort((a, b) => (b.endedAt ?? "").localeCompare(a.endedAt ?? ""))
}

export async function reasonView(thesisId: number): Promise<ReasonView> {
  const detail = await thesisDetail(thesisId)
  const thesis = detail.thesis
  const assetId = thesis.assetId ?? null
  const [asset, live, ended] = assetId
    ? await Promise.all([getAsset(assetId), assetTheses(assetId), assetTheses(assetId, true)])
    : [null, null, null]
  const pool = new Map<number, Thesis>()
  for (const t of [...(live?.theses ?? []), ...(ended?.theses ?? [])]) pool.set(t.id, t)
  const counterparts = (thesis.debate?.counterpartIds ?? []).map((id) => pool.get(id)).filter((t): t is Thesis => Boolean(t))

  const items = detail.backers.items
  const ranked = [...items].sort((a, b) => b.weight - a.weight)
  const [stats, open] = await Promise.all([
    traderStats(ranked.slice(0, 50).map((b) => b.traderId)).catch(() => []),
    assetId ? openPositions(assetId).catch(() => []) : Promise.resolve([]),
  ])
  const openById = new Map(open.map((o) => [o.id, o]))
  const byId = new Map(stats.map((s) => [s.traderId, s]))
  const backers: BackerRow[] = ranked.map((b) => {
    const s = byId.get(b.traderId)
    const p30 = s?.summary?.timeBasedPerformances?.["30D"]
    return {
      traderId: b.traderId,
      name: b.traderName,
      handle: s?.source?.handle ?? null,
      profileUrl: s?.source?.profileUrl ?? null,
      counts: b.counts,
      muted: b.muted,
      holding: b.holding?.direction ?? null,
      holdingSince: b.holding?.openedAt ?? null,
      openReturn: b.holding ? (openById.get(b.holding.positionId)?.currentReturnPercentage ?? null) : null,
      weight: b.weight,
      reasonsTotal: b.reasonsTotal,
      lastVoicedAt: b.lastVoicedAt,
      winRate30d: p30?.winRatePercentage ?? null,
      medianReturn30d: p30?.medianReturnPercentage ?? null,
      positions30d: p30?.positionsCount ?? null,
    }
  })

  let split = null
  if (thesis.end?.reason === "invalidated" && (thesis.side === "long" || thesis.side === "short") && assetId) {
    const counting = await liveCounting(assetId)
    split = stillHoldingSplit(thesis.side, items, counting[thesis.side])
  }
  const tl = voicesPerMonth(items, thesisId)
  const sideHeld = { long: 0, short: 0, none: 0 }
  for (const b of items) sideHeld[b.holding?.direction ?? "none"] += 1

  return {
    thesis,
    asset,
    contextNote: detail.contextNote,
    backers,
    backersTotal: detail.backers.total,
    backersReturned: detail.backers.returned,
    counterparts,
    timeline: tl.months,
    timelineReturned: tl.returned,
    timelineTotal: tl.total,
    split,
    sideHeld,
    price: open.length ? priceSummary(open) : null,
  }
}

export const DEFAULT_SCOREBOARD_ASSETS = [1, 822, 839, 2047]

/** Scoreboard over the reasons that ended in the last 30 days on the given assets. */
export async function scoreboard(assetIds: number[]) {
  const ids = [...new Set(assetIds)].slice(0, 10)
  const endedLists = await Promise.all(ids.map((id) => assetTheses(id, true).then((r) => r.theses ?? [])))
  const ended = endedLists.flat().filter((t) => t.end)
  const details = await Promise.all(ended.map((t) => thesisDetail(t.id).then((d) => ({ reason: t.end!.reason, backers: d.backers.items }))))
  const rows = tallyScoreboard(details)
  const stats = await traderStats(rows.slice(0, 50).map((r) => r.traderId)).catch(() => [])
  const byId = new Map(stats.map((s) => [s.traderId, s]))
  return {
    assetIds: ids,
    endedReasons: ended.length,
    minSample: SCOREBOARD_MIN_SAMPLE,
    rows: rows.map((r) => ({ ...r, profileUrl: byId.get(r.traderId)?.source?.profileUrl ?? null, handle: byId.get(r.traderId)?.source?.handle ?? null })),
  }
}

/** Market-wide reasons: the top live ones by weight, or the ones that ended lately, each with its asset. */
export async function explore(state: "live" | "ended", assetClass?: string) {
  const { theses } = await topTheses({ state, assetClass, limit: 50 })
  const list = state === "ended" ? [...theses].sort((a, b) => (b.end?.at ?? "").localeCompare(a.end?.at ?? "")) : theses
  const assets = await assetsByIds(list.map((t) => t.assetId))
  const byId = new Map(assets.map((a) => [a.id, a]))
  return list
    .filter((t) => t.kind === "standard")
    .map((t) => {
      const a = byId.get(t.assetId)
      return { ...t, asset: a ? { id: a.id, name: a.name, symbol: a.symbol, logoUrl: a.logoUrl } : null }
    })
}

/** Where traders piled in this week: net new traders per asset and side, with the open return. */
export async function moving() {
  const rows = await trending(7)
  const assets = await assetsByIds(rows.map((r) => r.assetId))
  const byId = new Map(assets.map((a) => [a.id, a]))
  return rows
    .filter((r) => byId.has(r.assetId))
    .map((r) => {
      const a = byId.get(r.assetId)!
      return { assetId: r.assetId, name: a.name, symbol: a.symbol, logoUrl: a.logoUrl, direction: r.direction, traders: r.traderCount, delta: r.delta, openReturn: r.openReturnPercent }
    })
}

/** One trader: 1, 7 and 30 day record, open positions with entries and returns, and the last 30 days of moves. */
export async function traderView(traderId: number) {
  const [stats, open, events] = await Promise.all([traderStats([traderId]), traderOpenPositions(traderId), traderRecentEvents(traderId)])
  const s = stats[0]
  if (!s) return null
  const assets = await assetsByIds([...open.map((o) => o.assetId), ...events.map((e) => e.assetId)])
  const byId = new Map(assets.map((a) => [a.id, { id: a.id, name: a.name, symbol: a.symbol, logoUrl: a.logoUrl }]))
  const perf = s.summary?.timeBasedPerformances
  const window = (k: "1D" | "7D" | "30D") => ({ winRate: perf?.[k]?.winRatePercentage ?? null, median: perf?.[k]?.medianReturnPercentage ?? null, positions: perf?.[k]?.positionsCount ?? 0 })
  return {
    traderId,
    name: s.source?.displayName ?? `Trader ${traderId}`,
    handle: s.source?.handle ?? null,
    platform: s.source?.platform ?? null,
    profileUrl: s.source?.profileUrl ?? null,
    avatarUrl: s.source?.avatarUrl ?? null,
    windows: { d1: window("1D"), d7: window("7D"), d30: window("30D") },
    open: open
      .map((o) => ({ id: o.id, asset: byId.get(o.assetId) ?? null, direction: o.direction, openAt: o.openAt, openPrice: o.openPrice, currentPrice: o.currentPrice, ret: o.currentReturnPercentage, quote: o.quoteSymbol }))
      .sort((a, b) => b.openAt.localeCompare(a.openAt)),
    moves: events.slice(0, 40).map((e) => ({ id: e.id, type: e.type, direction: e.direction, price: e.price, quote: e.quoteSymbol, at: e.timeOfEvent, asset: byId.get(e.assetId) ?? null })),
  }
}

/** Run `fn` over `items` with at most `n` in flight, keeping order. Centaur allows bursts, not floods. */
async function pool<T, R>(items: T[], n: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i])
      }
    })
  )
  return out
}

export const SCAN_ASSETS = 6
export const SCAN_LIVE = 10

/**
 * One trader's reasons. Centaur has no "theses by trader" read, so this scans the assets the trader
 * holds or posted on lately (at most 6), reads each asset's top 10 live reasons and every reason that
 * ended in the last 30 days, and keeps the ones that list this trader as a backer. Counts are "at least": a reason
 * outside the scanned assets, or past the first 50 backers, is not seen.
 */
export async function traderReasons(traderId: number) {
  const [open, views] = await Promise.all([traderOpenPositions(traderId).catch(() => []), traderViews(traderId).catch(() => [])])
  const assetIds = pickScanAssets(open, views, SCAN_ASSETS)
  let unreadLists = 0
  const listOf = (assetId: number, ended: boolean) =>
    assetTheses(assetId, ended)
      .catch(() => assetTheses(assetId, ended))
      .catch(() => {
        unreadLists += 1
        return null
      })
  const perAsset = await pool(assetIds, 4, async (assetId) => {
    const [live, ended] = await Promise.all([listOf(assetId, false), listOf(assetId, true)])
    // every ended reason Centaur lists (its last 30 days), but only the top live ones: a cap on the
    // ended list would drop older endings as new ones arrive, and the counts would drift day to day
    const standard = (l: typeof live) => (l?.theses ?? []).filter((t) => t.kind === "standard")
    return [...standard(live).slice(0, SCAN_LIVE), ...standard(ended)].map((t) => ({ assetId, t }))
  })
  const candidates = perAsset.flat()
  let unread = 0
  const found = await pool(candidates, 6, async ({ assetId, t }): Promise<TraderReasonRow | null> => {
    // one retry: a dropped read would silently shrink the counts, so a miss is counted and shown
    const d = await thesisDetail(t.id).catch(() => thesisDetail(t.id)).catch((err: Error) => {
      unread += 1
      console.warn(`trader ${traderId}: reason ${t.id} unread: ${err.message}`)
      return null
    })
    const b = d?.backers.items.find((x) => x.traderId === traderId)
    if (!d || !b) return null
    const th = d.thesis
    return {
      thesisId: t.id,
      assetId,
      title: th.title,
      side: th.side,
      horizon: th.horizon,
      wrongIf: th.wrongIf,
      backerCount: th.backerCount,
      endReason: th.end?.reason ?? null,
      endAt: th.end?.at ?? null,
      holding: b.holding?.direction ?? null,
      counts: b.counts,
      lastVoicedAt: b.lastVoicedAt,
    }
  })
  const rows = found.filter((r): r is TraderReasonRow => r !== null)
  const summary = traderReasonSummary(rows)
  const assets = await assetsByIds([...new Set(rows.map((r) => r.assetId))])
  const byId = new Map(assets.map((a) => [a.id, { id: a.id, name: a.name, symbol: a.symbol, logoUrl: a.logoUrl }]))
  const withAsset = (r: TraderReasonRow) => ({ ...r, asset: byId.get(r.assetId) ?? null })
  return {
    traderId,
    readAt: new Date().toISOString(),
    scannedAssets: assetIds.length,
    scannedReasons: candidates.length,
    /** Reasons Centaur did not answer for, even after a retry. Non-zero means the counts are short. */
    unread: unread + unreadLists,
    live: summary.live.map(withAsset),
    ended: summary.ended.map(withAsset),
    provenWrong: summary.provenWrong,
    stillHolding: summary.stillHolding,
    stillHoldingNoLiveReason: summary.stillHoldingNoLiveReason,
    noLiveReasonIds: summary.noLiveReasonIds,
  }
}
