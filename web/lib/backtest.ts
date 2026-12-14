/**
 * Replays the early warning against history. For each reason, rebuild from Centaur's open and
 * close events how many of its backers held its side at each daily read, then apply the same
 * `weakening` rule the daily job uses. Pure: no network, no clock.
 */
import type { Side } from "./centaur/types"
import { weakening } from "./rules.ts"

const DAY = 86_400_000

export interface TradeEventLite {
  positionId: number
  traderId: number
  type: string
  direction: Side
  timeOfEvent: string
}

export interface OpenPositionLite {
  id: number
  traderId: number
  direction: Side
  openAt: string
}

export interface Span {
  traderId: number
  direction: Side
  openAt: number
  closeAt: number
}

/**
 * One holding interval per position. A close with no open in the data means the position was opened
 * before the events reach back, so it counts from the start. A position still open now never closes.
 * A position with an open, no close, and not open now has a missing close: it is left out and counted.
 */
export function spansFrom(events: TradeEventLite[], openNow: OpenPositionLite[]): { spans: Span[]; missingClose: number } {
  const byId = new Map<number, { traderId: number; direction: Side; open?: number; close?: number }>()
  for (const e of events) {
    if (e.type !== "open" && e.type !== "close") continue
    const t = Date.parse(e.timeOfEvent)
    if (!Number.isFinite(t)) continue
    const p = byId.get(e.positionId) ?? { traderId: e.traderId, direction: e.direction }
    if (e.type === "open") p.open = p.open === undefined ? t : Math.min(p.open, t)
    else p.close = p.close === undefined ? t : Math.max(p.close, t)
    byId.set(e.positionId, p)
  }
  const stillOpen = new Map(openNow.map((o) => [o.id, o]))
  for (const o of openNow) {
    const p = byId.get(o.id) ?? { traderId: o.traderId, direction: o.direction }
    const t = Date.parse(o.openAt)
    if (p.open === undefined && Number.isFinite(t)) p.open = t
    byId.set(o.id, p)
  }
  const spans: Span[] = []
  let missingClose = 0
  for (const [id, p] of byId) {
    let closeAt: number
    if (stillOpen.has(id)) closeAt = Infinity
    else if (p.close !== undefined) closeAt = p.close
    else {
      missingClose += 1
      continue
    }
    spans.push({ traderId: p.traderId, direction: p.direction, openAt: p.open ?? -Infinity, closeAt })
  }
  return { spans, missingClose }
}

/** Distinct backers with an open position on `side` at time `t`. */
export function holdersAt(spans: Span[], backers: ReadonlySet<number>, side: Side, t: number): number {
  const on = new Set<number>()
  for (const s of spans) if (s.direction === side && backers.has(s.traderId) && s.openAt <= t && t < s.closeAt) on.add(s.traderId)
  return on.size
}

/** The daily job's read times (06:30 UTC) strictly inside (from, to). */
export function readTimes(from: number, to: number): number[] {
  const out: number[] = []
  const first = new Date(from)
  let t = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), first.getUTCDate(), 6, 30)
  if (t <= from) t += DAY
  for (; t < to; t += DAY) out.push(t)
  return out
}

export interface Replay {
  reads: number[]
  holders: number[]
  /** read times at which the warning would have fired */
  fires: number[]
}

/** Run the warning rule over a reason's daily reads between `from` and `to`. */
export function replay(spans: Span[], backers: ReadonlySet<number>, side: Side, from: number, to: number): Replay {
  const reads = readTimes(from, to)
  const holders = reads.map((t) => holdersAt(spans, backers, side, t))
  const fires: number[] = []
  for (let i = 1; i < reads.length; i++) if (weakening(holders[i - 1], holders[i])) fires.push(reads[i])
  return { reads, holders, fires }
}

export interface Outcome {
  thesisId: number
  group: string
  fired: boolean
  /** whole days from the first warning to the end; null when it never fired or the reason is live */
  leadDays: number | null
  /** most backers on its side at any read in the window: below 2, the rule cannot fire */
  peakHolders: number
}

export function outcome(thesisId: number, group: string, r: Replay, endAt: number | null): Outcome {
  const fired = r.fires.length > 0
  return {
    thesisId,
    group,
    fired,
    leadDays: fired && endAt !== null ? Math.floor((endAt - r.fires[0]) / DAY) : null,
    peakHolders: r.holders.length ? Math.max(...r.holders) : 0,
  }
}

export interface GroupSummary {
  group: string
  reasons: number
  /** reasons that ever had 2 or more backers on their side, so the rule could fire at all */
  eligible: number
  fired: number
  /** fired / eligible, in percent, one decimal; null with no eligible reasons */
  rate: number | null
  medianLeadDays: number | null
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function summarize(outcomes: Outcome[]): GroupSummary[] {
  const groups = [...new Set(outcomes.map((o) => o.group))]
  return groups.map((group) => {
    const all = outcomes.filter((o) => o.group === group)
    const eligible = all.filter((o) => o.peakHolders >= 2)
    const fired = eligible.filter((o) => o.fired)
    const leads = fired.map((o) => o.leadDays).filter((d): d is number => d !== null)
    return {
      group,
      reasons: all.length,
      eligible: eligible.length,
      fired: fired.length,
      rate: eligible.length ? Math.round((fired.length / eligible.length) * 1000) / 10 : null,
      medianLeadDays: median(leads),
    }
  })
}
