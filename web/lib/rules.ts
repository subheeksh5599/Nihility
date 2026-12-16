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

export interface PriceSide {
  positions: number
  avgEntry: number | null
  avgReturn: number | null
}

/** Current mark and each side's average entry and open return, from open positions on one asset. */
export function priceSummary(rows: { direction: "long" | "short"; openPrice: number | null; currentPrice: number | null; currentReturnPercentage: number | null; quoteSymbol: string | null }[]) {
  const side = (d: "long" | "short"): PriceSide => {
    const r = rows.filter((x) => x.direction === d)
    const entries = r.map((x) => x.openPrice).filter((v): v is number => v != null && Number.isFinite(v))
    const rets = r.map((x) => x.currentReturnPercentage).filter((v): v is number => v != null && Number.isFinite(v))
    return {
      positions: r.length,
      avgEntry: entries.length ? entries.reduce((a, b) => a + b, 0) / entries.length : null,
      avgReturn: rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : null,
    }
  }
  const marks = rows.map((x) => x.currentPrice).filter((v): v is number => v != null && Number.isFinite(v))
  // the most common quote currency, so a USDT and a USD row do not mix silently
  const quotes = rows.map((x) => x.quoteSymbol).filter(Boolean) as string[]
  const quote = quotes.sort((a, b) => quotes.filter((q) => q === b).length - quotes.filter((q) => q === a).length)[0] ?? null
  return { current: marks.length ? marks[marks.length - 1] : null, quote, long: side("long"), short: side("short") }
}

/** Backers leaving: holders still on the reason's side fell by at least a quarter (and by 2 or more) since the last read. */
export function weakening(before: number | null | undefined, now: number): boolean {
  if (before == null || before <= 0) return false
  return before - now >= 2 && (before - now) / before >= 0.25
}

/**
 * Funds and quote symbols that track an asset Centaur already lists, so pasting VOO
 * follows the S&P 500's reasons. Asset ids are Centaur's: 839 S&P 500, 848 QQQ (Nasdaq 100),
 * 836 Russell 2000, 2047 gold, 723 silver, 1 bitcoin, 10 ether.
 */
export const TRACKS: Record<string, { assetId: number; tracks: string }> = {
  VOO: { assetId: 839, tracks: "S&P 500" },
  SPY: { assetId: 839, tracks: "S&P 500" },
  IVV: { assetId: 839, tracks: "S&P 500" },
  SPLG: { assetId: 839, tracks: "S&P 500" },
  SPX: { assetId: 839, tracks: "S&P 500" },
  US500: { assetId: 839, tracks: "S&P 500" },
  QQQM: { assetId: 848, tracks: "Nasdaq 100" },
  NDX: { assetId: 848, tracks: "Nasdaq 100" },
  NAS100: { assetId: 848, tracks: "Nasdaq 100" },
  IWM: { assetId: 836, tracks: "Russell 2000" },
  RUT: { assetId: 836, tracks: "Russell 2000" },
  GLD: { assetId: 2047, tracks: "gold" },
  IAU: { assetId: 2047, tracks: "gold" },
  GLDM: { assetId: 2047, tracks: "gold" },
  XAUUSD: { assetId: 2047, tracks: "gold" },
  XAGUSD: { assetId: 723, tracks: "silver" },
  IBIT: { assetId: 1, tracks: "bitcoin" },
  FBTC: { assetId: 1, tracks: "bitcoin" },
  GBTC: { assetId: 1, tracks: "bitcoin" },
  BTCUSD: { assetId: 1, tracks: "bitcoin" },
  ETHA: { assetId: 10, tracks: "ether" },
  ETHUSD: { assetId: 10, tracks: "ether" },
}

export function trackedBy(ticker: string) {
  return TRACKS[ticker.trim().replace(/^\$/, "").toUpperCase()] ?? null
}

export type ScoreSort = "ended" | "least-wrong" | "most-wrong" | "played-out"

/**
 * Scoreboard view controls: a name search, a floor on ended reasons and a sort.
 * "least-wrong" and "most-wrong" rank only traders with a share (at least the minimum sample);
 * the rest follow, by ended count.
 */
export function viewScoreboard<R extends { name: string; ended: number; invalidated: number; played_out: number; target_hit: number; wrongShare: number | null }>(
  rows: R[],
  opts: { q?: string; minEnded?: number; sort?: ScoreSort }
): R[] {
  const q = opts.q?.trim().toLowerCase() ?? ""
  const kept = rows.filter((r) => r.ended >= (opts.minEnded ?? 1) && (!q || r.name.toLowerCase().includes(q)))
  const byEnded = (a: R, b: R) => b.ended - a.ended || a.name.localeCompare(b.name)
  const sort = opts.sort ?? "ended"
  if (sort === "ended") return [...kept].sort(byEnded)
  if (sort === "played-out") return [...kept].sort((a, b) => b.played_out + b.target_hit - (a.played_out + a.target_hit) || byEnded(a, b))
  const scored = kept.filter((r) => r.wrongShare != null)
  const rest = kept.filter((r) => r.wrongShare == null).sort(byEnded)
  const dir = sort === "least-wrong" ? 1 : -1
  return [...scored.sort((a, b) => dir * (a.wrongShare! - b.wrongShare!) || byEnded(a, b)), ...rest]
}

export type DigestMode = "changes" | "weekly" | "off"

/** How much a live reason must move before a round-up mentions it: small daily wiggles stay quiet. */
export const CHANGE_FLOOR = 2

export interface ReasonSnapshotLite {
  backers: number | null
  holding: number | null
}

/**
 * What changed on a live reason since the holder was last told, as one plain clause, or null.
 * The first look sets the baseline silently; ends and reopens are not repeated here because they
 * were already sent the moment they happened.
 */
export function reasonChange(seen: ReasonSnapshotLite & { state: string | null }, now: ReasonSnapshotLite & { state: string }, side: string): string | null {
  if (seen.state == null || now.state !== "live" || seen.state !== "live") return null
  const parts: string[] = []
  if (seen.holding != null && now.holding != null && Math.abs(now.holding - seen.holding) >= CHANGE_FLOOR) {
    parts.push(`traders still holding ${side} ${seen.holding} → ${now.holding}`)
  }
  if (seen.backers != null && now.backers != null && Math.abs(now.backers - seen.backers) >= CHANGE_FLOOR) {
    parts.push(`backers ${seen.backers} → ${now.backers}`)
  }
  return parts.length ? parts.join(", ") : null
}

export function hourLabel(h: number): string {
  const hh = ((h % 24) + 24) % 24
  return `${hh % 12 === 0 ? 12 : hh % 12}:00 ${hh < 12 ? "am" : "pm"}`
}

export interface RoundupInput {
  mode: DigestMode
  isWeeklyDay: boolean
  hour: number
  settingsUrl: string
  changes: { title: string; url: string; change: string }[]
  summary: { title: string; url: string; state: string }[]
  warnings: string[]
  moves: string[]
  reminders: string[]
}

/** One message a day at the holder's hour, with only what is new. Null when there is nothing to say. */
export function composeRoundup(r: RoundupInput): { subject: string; html: string; sections: string[] } | null {
  const out: string[] = []
  const sections: string[] = []
  const link = (title: string, url: string) => `<a href="${url}">${tgEscape(title)}</a>`
  if (r.warnings.length) {
    sections.push("warnings")
    out.push(`<b>Backers leaving</b>`, ...r.warnings, ``)
  }
  if (r.mode === "changes" && r.changes.length) {
    sections.push("changes")
    out.push(`<b>What moved on your reasons</b>`, ...r.changes.map((c) => `• ${link(c.title, c.url)}: ${tgEscape(c.change)}`), ``)
  }
  if (r.mode === "weekly" && r.isWeeklyDay && r.summary.length) {
    sections.push("week")
    out.push(`<b>Your reasons this week</b>`, ...r.summary.map((c) => `• ${link(c.title, c.url)}: ${tgEscape(c.state)}`), ``)
  }
  if (r.moves.length) {
    sections.push("moves")
    out.push(`<b>Moves by traders you follow</b>`, ...r.moves.slice(0, 30), ``)
  }
  if (r.reminders.length) {
    sections.push("reminders")
    out.push(`<b>Look again</b>`, ...r.reminders, ``)
  }
  if (!sections.length) return null
  const when = r.mode === "weekly" ? "Mondays, plus anything urgent" : "only when something changed"
  out.push(`<i>Sent at ${hourLabel(r.hour)} your time, ${when}. Ends always come at once.</i> <a href="${r.settingsUrl}">Change when</a>`)
  const subject = sections[0] === "warnings" ? "Backers are leaving a reason you hold" : sections.includes("changes") || sections.includes("week") ? "Your reasons: what moved" : "Your Nihility round-up"
  return { subject, html: out.join("\n"), sections }
}

/** A time zone name the server can use, or null. */
export function validTz(tz: unknown): string | null {
  if (typeof tz !== "string" || tz.length > 64) return null
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz })
    return tz
  } catch {
    return null
  }
}

/** What the bot needs to answer "why would anyone hold X?" with the top live reason. */
export interface WhyInput {
  asset: { name: string; symbol: string }
  /** the fund or quote symbol the person typed, when it was read as another asset (VOO as the S&P 500) */
  via: string | null
  thesis: { title: string; side: string; horizon: string; wrongIf: string; backerCount: number } | null
  /** backers among the first `seen` who still hold the reason's side */
  onSide: number | null
  seen: number
  liveCount: number
  reasonUrl: string | null
  assetUrl: string
}

/** The bot's answer to /why, in Telegram HTML. Only Centaur's published state and counts, no guess. */
export function whyMessage(w: WhyInput): string {
  const head = `<b>${tgEscape(w.asset.name)}</b> (${tgEscape(w.asset.symbol)})${w.via ? `, read from ${tgEscape(w.via)}` : ""}`
  if (!w.thesis) return [head, "", "No live reason from traders with money in today.", "", `<a href="${w.assetUrl}">Open it on Nihility</a>`].join("\n")
  const t = w.thesis
  const holding = w.onSide === null ? null : `${w.onSide} of ${w.seen} backers${w.seen < t.backerCount ? " shown" : ""} still hold ${tgEscape(t.side)}`
  return [
    head,
    "",
    `Top live reason (${tgEscape(t.side)}, ${tgEscape(horizonLabel(t.horizon).toLowerCase())}):`,
    `<a href="${w.reasonUrl}">${tgEscape(t.title)}</a>`,
    "",
    `<b>Proven wrong if:</b> ${tgEscape(t.wrongIf)}`,
    "",
    [`${t.backerCount} backer${t.backerCount === 1 ? "" : "s"}`, holding, `${w.liveCount} live reason${w.liveCount === 1 ? "" : "s"} on it`].filter(Boolean).join(" · "),
    `<a href="${w.assetUrl}">All reasons</a> · tap "This is why I hold" there to hear the day it ends.`,
  ].join("\n")
}

/** The text after /why, or after the bot's name in an inline query, as one ticker; null when it is not one. */
export function whyQuery(text: string): string | null {
  const q = text
    .replace(/^\/why(@\w+)?/i, "")
    .trim()
    .replace(/^\$/, "")
    .toUpperCase()
  return /^[A-Z0-9][A-Z0-9.\-]{0,11}$/.test(q) ? q : null
}

// ---- Check an account ------------------------------------------------------

/**
 * What someone typed to find a trader: "@PeterLBrandt", "x.com/PeterLBrandt", a profile URL or a
 * plain name. Returns the search text for Centaur's trader directory, or null when nothing usable.
 */
export function traderQuery(input: string): string | null {
  let s = input.trim()
  const url = s.match(/^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,15})(?:[/?#].*)?$/i)
  if (url) return url[1]
  s = s.replace(/^@/, "").replace(/\s+/g, " ")
  if (s.length < 2 || s.length > 40) return null
  if (!/^[\p{L}\p{N}_ .'-]+$/u.test(s)) return null
  return s
}

/**
 * Centaur has no "reasons by trader" read, so the assets to scan are picked from what the trader
 * holds now (weighted 5) and what they posted views on lately (1 each). Most-weighted first.
 */
export function pickScanAssets(open: { assetId: number }[], views: { assetId: number }[], max = 6): number[] {
  const weight = new Map<number, number>()
  for (const o of open) weight.set(o.assetId, (weight.get(o.assetId) ?? 0) + 5)
  for (const v of views) weight.set(v.assetId, (weight.get(v.assetId) ?? 0) + 1)
  return [...weight.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, max).map(([id]) => id)
}

export interface TraderReasonRow {
  thesisId: number
  assetId: number
  title: string
  side: Side
  horizon: string
  wrongIf: string
  backerCount: number
  endReason: string | null
  endAt: string | null
  /** The trader's own position on this asset now, as Centaur lists it on the backer row. */
  holding: "long" | "short" | null
  /** Whether the trader still counts toward the thesis (Centaur drops backers who flip or exit). */
  counts: boolean
  lastVoicedAt: string | null
}

export interface TraderReasonSummary {
  live: TraderReasonRow[]
  ended: TraderReasonRow[]
  provenWrong: number
  /** Proven wrong, and the trader still holds the side it argued. */
  stillHolding: number
  /** Of those, how many have no other live reason of theirs on the same asset and side. */
  stillHoldingNoLiveReason: number
  /** Thesis ids in `stillHolding` that have no other live reason, for the card's highlight. */
  noLiveReasonIds: number[]
}

/** Arithmetic over one trader's reasons: live, ended, and proven wrong but still held. */
export function traderReasonSummary(rows: TraderReasonRow[]): TraderReasonSummary {
  const live = rows.filter((r) => !r.endReason).sort((a, b) => b.backerCount - a.backerCount || a.thesisId - b.thesisId)
  const ended = rows.filter((r) => r.endReason).sort((a, b) => (b.endAt ?? "").localeCompare(a.endAt ?? "") || a.thesisId - b.thesisId)
  const liveSides = new Set(live.filter((r) => r.side !== "both").map((r) => `${r.assetId}:${r.side}`))
  const wrong = ended.filter((r) => r.endReason === "invalidated")
  const held = wrong.filter((r) => r.side !== "both" && r.holding === r.side)
  const bare = held.filter((r) => !liveSides.has(`${r.assetId}:${r.side}`))
  return { live, ended, provenWrong: wrong.length, stillHolding: held.length, stillHoldingNoLiveReason: bare.length, noLiveReasonIds: bare.map((r) => r.thesisId) }
}

/** The line a share card and an X post carry. Plain counts, no verdict on the person. */
export function traderReasonLine(handleOrName: string, s: Pick<TraderReasonSummary, "live" | "provenWrong" | "stillHolding">): string {
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`
  const parts = [n(s.live.length, "reason live", "reasons live"), `${s.provenWrong} proven wrong`]
  if (s.provenWrong) parts.push(`still holding ${s.stillHolding}`)
  return `${handleOrName}: ${parts.join(", ")}`
}
