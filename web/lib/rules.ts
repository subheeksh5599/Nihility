// Pure rules from docs/DESIGN.md §3. No I/O here, so every rule has a unit test.
import type { Backer, EndReason, Horizon, Side, Thesis } from "./centaur/types"

export const HORIZON_LABEL: Record<string, string> = {
  tactical: "Short term",
  swing: "Medium term",
  structural: "Long term",
}

export const END_LABEL: Record<string, string> = {
  invalidated: "Proven wrong",
  target_hit: "Target hit",
  played_out: "Played out",
  expired: "Expired",
}

export function horizonLabel(h: Horizon | string | null | undefined): string {
  return (h && HORIZON_LABEL[h]) || "Time frame not stated"
}

export function endLabel(reason: EndReason | string | null | undefined): string {
  return (reason && END_LABEL[reason]) || "Ended"
}

export const SIDE_LABEL: Record<Side, string> = { long: "Long", short: "Short", both: "Both sides" }

/**
 * Order reasons for display: real claims ("standard") by weight first; the catch-all
 * "technical" bucket (chart readings with no single claim) goes last.
 */
export function rankReasons<T extends Pick<Thesis, "kind" | "importance">>(list: T[]): T[] {
  return [...list].sort((a, b) => Number(a.kind !== "standard") - Number(b.kind !== "standard") || b.importance - a.importance)
}

/** A thesis reads as live while it has no end. Status strings can gain values; the end is the rule. */
export function isLive(t: Pick<Thesis, "end">): boolean {
  return !t.end
}

export interface StillHoldingSplit {
  backers: number
  still: number
  otherLiveReason: number
  noLiveReason: number
}

/**
 * For a thesis on side S that ended as invalidated:
 *   still          = backers whose holding.direction == S
 *   other_live     = still ∩ traders counting on a live thesis on the same asset and side
 *   no_live_reason = still − other_live
 * `liveCounting` holds the trader ids counting on live theses on side S of the same asset.
 * A "both" thesis has no single side, so nobody can be "still" on it.
 */
export function stillHoldingSplit(side: Side, backers: Pick<Backer, "traderId" | "holding">[], liveCounting: Set<number>): StillHoldingSplit {
  const still = side === "both" ? [] : backers.filter((b) => b.holding?.direction === side)
  const other = still.filter((b) => liveCounting.has(b.traderId))
  return { backers: backers.length, still: still.length, otherLiveReason: other.length, noLiveReason: still.length - other.length }
}

/** Trader ids that count on any live thesis per side, from the live theses' backer lists. */
export function liveCountingBySide(live: { side: Side; backers: Pick<Backer, "traderId" | "counts">[] }[]): Record<"long" | "short", Set<number>> {
  const out = { long: new Set<number>(), short: new Set<number>() }
  for (const t of live) {
    if (t.side !== "long" && t.side !== "short") continue
    for (const b of t.backers) if (b.counts) out[t.side].add(b.traderId)
  }
  return out
}

/** Reasons voiced per month, rebuilt from backer reason post dates (a lower bound: lists are capped). */
export function voicesPerMonth(backers: Pick<Backer, "reasons" | "reasonsTotal">[], thesisId?: number): { months: { month: string; voices: number }[]; returned: number; total: number } {
  const counts = new Map<string, number>()
  let returned = 0
  let total = 0
  for (const b of backers) {
    total += b.reasonsTotal ?? 0
    for (const r of b.reasons ?? []) {
      if (thesisId !== undefined && r.attachedThesisId !== null && r.attachedThesisId !== thesisId) continue
      if (!r.messageWrittenAt) continue
      returned += 1
      const m = r.messageWrittenAt.slice(0, 7)
      counts.set(m, (counts.get(m) ?? 0) + 1)
    }
  }
  const keys = [...counts.keys()].sort()
  if (!keys.length) return { months: [], returned, total }
  // fill the gaps so a quiet month shows as zero instead of disappearing
  const months: { month: string; voices: number }[] = []
  let [y, m] = keys[0].split("-").map(Number)
  const [ly, lm] = keys[keys.length - 1].split("-").map(Number)
  while (y < ly || (y === ly && m <= lm)) {
    const k = `${y}-${String(m).padStart(2, "0")}`
    months.push({ month: k, voices: counts.get(k) ?? 0 })
    m += 1
    if (m > 12) {
      m = 1
      y += 1
    }
  }
  return { months, returned, total }
}

/** An ended short-term reason does not alert someone whose own reason is long term. */
export function shouldAlert(adoptedHorizon: string | null | undefined, endedHorizon: string | null | undefined): boolean {
  const rank: Record<string, number> = { tactical: 0, swing: 1, structural: 2 }
  if (!adoptedHorizon || !endedHorizon || !(adoptedHorizon in rank) || !(endedHorizon in rank)) return true
  return rank[endedHorizon] >= rank[adoptedHorizon]
}

/** "ended as of 3 Dec 2026": an ended thesis can read live again, so never "dead". */
export function formatDay(iso: string | null | undefined): string {
  if (!iso) return "date not given"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "date not given"
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
}

export type StatusChange = "ended" | "reopened" | null

/** Compare the stored state of an adopted reason with a fresh read. */
export function statusChange(previous: "live" | "ended" | null, nowEnded: boolean): StatusChange {
  if (previous === "live" && nowEnded) return "ended"
  if (previous === "ended" && !nowEnded) return "reopened"
  return null
}

/** Telegram HTML mode: escape the three characters it parses. Thesis text is untrusted. */
export function tgEscape(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

export const SCOREBOARD_MIN_SAMPLE = 5

export interface ScoreRow {
  traderId: number
  name: string
  ended: number
  invalidated: number
  played_out: number
  target_hit: number
  expired: number
  /** share of the reasons they backed that were proven wrong; null below the minimum sample */
  wrongShare: number | null
}

/**
 * Reason scoreboard (DESIGN §3): per trader, over the ended reasons they backed, how each ended.
 * Counts only, plus a share once the sample reaches SCOREBOARD_MIN_SAMPLE.
 */
export function tallyScoreboard(ended: { reason: string; backers: { traderId: number; traderName: string }[] }[], min = SCOREBOARD_MIN_SAMPLE): ScoreRow[] {
  const rows = new Map<number, ScoreRow>()
  for (const t of ended) {
    const key = (["invalidated", "played_out", "target_hit", "expired"] as const).find((k) => k === t.reason)
    if (!key) continue
    for (const b of t.backers) {
      const r = rows.get(b.traderId) ?? { traderId: b.traderId, name: b.traderName, ended: 0, invalidated: 0, played_out: 0, target_hit: 0, expired: 0, wrongShare: null }
      r.ended += 1
      r[key] += 1
      rows.set(b.traderId, r)
    }
  }
  return [...rows.values()]
    .map((r) => ({ ...r, wrongShare: r.ended >= min ? r.invalidated / r.ended : null }))
    .sort((a, b) => b.ended - a.ended || a.invalidated - b.invalidated || a.name.localeCompare(b.name))
}

/**
 * Tickers from pasted text: a comma/space/newline list, or a broker CSV export
 * (first column named symbol/ticker/instrument, or the first column if no header matches).
 * Uppercased, deduplicated, at most `max`.
 */
export function parseTickers(text: string, max = 30): string[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  let out: string[] = []
  const looksCsv = lines.length > 1 && lines[0].includes(",") && /[a-z]/i.test(lines[0]) && lines.slice(1).every((l) => l.includes(","))
  if (looksCsv) {
    const head = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, "").toLowerCase())
    let col = head.findIndex((h) => ["symbol", "ticker", "instrument", "asset", "code"].includes(h))
    const hasHeader = col >= 0
    if (col < 0) col = 0
    out = lines.slice(hasHeader ? 1 : 0).map((l) => (l.split(",")[col] ?? "").trim().replace(/^"|"$/g, ""))
  } else {
    out = text.split(/[\s,;]+/)
  }
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of out) {
    const t = raw.replace(/^\$/, "").toUpperCase()
    if (!/^[A-Z0-9.&-]{1,12}$/.test(t) || seen.has(t)) continue
    seen.add(t)
    result.push(t)
    if (result.length >= max) break
  }
  return result
}
