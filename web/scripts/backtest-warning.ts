/**
 * Backtest the early warning on real Centaur history.
 *
 *   node --env-file=.env.local scripts/backtest-warning.ts
 *
 * Reasons that ended in the last 30 days are replayed over their final 30 days; live reasons over
 * the last 30 days, as the control. Each daily read counts the reason's first 50 backers holding its
 * side (what the daily job reads), rebuilt from open and close events, and applies `weakening`.
 * Writes data/warning-backtest.json.
 */
import { writeFileSync } from "node:fs"

import { holdersAt, outcome, replay, spansFrom, summarize, type OpenPositionLite, type Outcome, type TradeEventLite } from "../lib/backtest.ts"

const BASE = "https://api.centaur.io/v2"
const KEY = process.env.CENTAUR_API_KEY?.trim()
if (!KEY) throw new Error("CENTAUR_API_KEY is not set")

const DAY = 86_400_000
const NOW = Date.now()
const WINDOW = 30 * DAY
const CLASSES = ["crypto", "stocks", "indices", "commodities", "fx"]

type Side = "long" | "short"
interface ThesisRow {
  id: number
  assetId: number
  side: string
  title: string
  firstVoicedAt: string | null
  end: { at: string; reason: string } | null
}
interface Page<T> {
  results?: T[]
  items?: T[]
  theses?: T[]
  meta?: { hasMore?: boolean; nextCursor?: string | null }
}

let calls = 0
async function get<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const url = `${BASE}${path}?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`
  for (let attempt = 0; ; attempt++) {
    calls += 1
    const res = await fetch(url, { headers: { "x-api-key": KEY!, accept: "application/json" } })
    if (res.status === 429 && attempt < 5) {
      const wait = Number(res.headers.get("retry-after")) || 2 ** attempt
      await new Promise((r) => setTimeout(r, wait * 1000))
      continue
    }
    const body = (await res.json().catch(() => ({}))) as { data?: T; error?: { message?: string; details?: unknown } }
    if (!res.ok) throw new Error(`${res.status} ${path}?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString().slice(0, 300)}: ${body.error?.message ?? "no message"} ${JSON.stringify(body.error?.details ?? "")}`)
    return body.data as T
  }
}

const rows = <T>(d: Page<T> | T[]): T[] => (Array.isArray(d) ? d : (d.results ?? d.items ?? d.theses ?? []))

async function all<T>(path: string, params: Record<string, string | number>): Promise<T[]> {
  const out: T[] = []
  let cursor: string | undefined
  do {
    const d = await get<Page<T>>(path, cursor ? { ...params, cursor } : params)
    out.push(...rows(d))
    cursor = d.meta?.hasMore ? (d.meta.nextCursor ?? undefined) : undefined
  } while (cursor)
  return out
}

/** Run `fn` over `items` with at most `n` in flight. */
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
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

const chunks = <T>(xs: T[], size: number) => Array.from({ length: Math.ceil(xs.length / size) }, (_, i) => xs.slice(i * size, i * size + size))

function groupOf(t: ThesisRow): string | null {
  if (!t.end) return "live"
  if (NOW - Date.parse(t.end.at) > WINDOW) return null
  if (t.end.reason === "invalidated") return "proven wrong"
  if (t.end.reason === "played_out" || t.end.reason === "target_hit") return "played out or hit target"
  if (t.end.reason === "expired") return "expired"
  return null
}

async function main() {
  // 1. Every asset that has a reason in any class, then every reason on those assets.
  const assetIds = new Set<number>()
  for (const assetClass of CLASSES)
    for (const state of ["live", "ended"])
      for (const side of ["long", "short"]) for (const t of rows(await get<Page<ThesisRow>>("/theses", { state, assetClass, side, limit: 50 }))) assetIds.add(t.assetId)

  const theses = new Map<number, ThesisRow>()
  await pool([...assetIds], 6, async (a) => {
    // this response names the asset once at the top, not on each reason
    for (const state of ["live", "ended"]) for (const t of rows(await get<Page<ThesisRow>>(`/assets/${a}/theses`, { state, limit: 50 }))) theses.set(t.id, { ...t, assetId: a })
  })
  const picked = [...theses.values()].filter((t) => Number.isInteger(t.assetId) && (t.side === "long" || t.side === "short") && groupOf(t) !== null)
  if (!picked.length) throw new Error(`no reasons to replay (assets ${assetIds.size}, reasons ${theses.size}); the response shape may have changed`)

  // 2. Backers as the daily job reads them: the first 50.
  let truncated = 0
  const backersOf = new Map<number, number[]>()
  // what Centaur says each live reason's backers hold today, to check the rebuilt count against
  const onSideToday = new Map<number, number>()
  await pool(picked, 6, async (t) => {
    const d = await get<{ backers: { items: { traderId: number; holding: { direction: string } | null }[]; total?: number } }>(`/theses/${t.id}`, { backerLimit: 50 })
    backersOf.set(t.id, d.backers.items.map((b) => b.traderId))
    if (!t.end) onSideToday.set(t.id, d.backers.items.filter((b) => b.holding?.direction === t.side).length)
    if ((d.backers.total ?? 0) > d.backers.items.length) truncated += 1
  })
  const symbols = new Map<number, string>()
  for (const ids of chunks([...new Set(picked.map((t) => t.assetId))], 200))
    for (const a of rows(await get<Page<{ id: number; symbol: string }>>("/assets", { assetIds: ids.join(","), limit: 200 }))) symbols.set(a.id, a.symbol)

  // 3. Per asset: open and close events since the earliest window, plus what is open now.
  const since = new Date(NOW - 2 * WINDOW - 2 * DAY).toISOString()
  const byAsset = new Map<number, ThesisRow[]>()
  for (const t of picked) byAsset.set(t.assetId, [...(byAsset.get(t.assetId) ?? []), t])

  const outcomes: (Outcome & { title: string; asset: string; side: Side; firstWarning: string | null; endedAt: string | null })[] = []
  let missingClose = 0
  const check = { compared: 0, exact: 0, offByOne: 0, worst: 0 }
  await pool([...byAsset.entries()], 4, async ([assetId, list]) => {
    const traders = [...new Set(list.flatMap((t) => backersOf.get(t.id) ?? []))]
    const events: TradeEventLite[] = []
    const openNow: OpenPositionLite[] = []
    for (const ids of chunks(traders, 200)) {
      events.push(...(await all<TradeEventLite>("/events", { assetIds: assetId, traderIds: ids.join(","), types: "open,close", startTime: since, limit: 200 })))
      openNow.push(...(await all<OpenPositionLite>("/positions/open", { assetIds: assetId, traderIds: ids.join(","), limit: 200 })))
    }
    const s = spansFrom(events, openNow)
    missingClose += s.missingClose
    for (const t of list) {
      const side = t.side as Side
      const endAt = t.end ? Date.parse(t.end.at) : null
      const to = endAt ?? NOW
      const from = Math.max(to - WINDOW, t.firstVoicedAt ? Date.parse(t.firstVoicedAt) : -Infinity)
      const backers = new Set(backersOf.get(t.id) ?? [])
      const r = replay(s.spans, backers, side, from, to)
      const today = onSideToday.get(t.id)
      if (today !== undefined) {
        const diff = Math.abs(holdersAt(s.spans, backers, side, NOW) - today)
        check.compared += 1
        if (diff === 0) check.exact += 1
        if (diff <= 1) check.offByOne += 1
        check.worst = Math.max(check.worst, diff)
      }
      outcomes.push({
        ...outcome(t.id, groupOf(t)!, r, endAt),
        title: t.title,
        asset: symbols.get(assetId) ?? String(assetId),
        side,
        firstWarning: r.fires.length ? new Date(r.fires[0]).toISOString() : null,
        endedAt: t.end?.at ?? null,
      })
    }
  })

  outcomes.sort((a, b) => a.group.localeCompare(b.group) || a.thesisId - b.thesisId)
  const order = ["proven wrong", "played out or hit target", "expired", "live"]
  const summary = summarize(outcomes).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group))
  const result = {
    generatedAt: new Date(NOW).toISOString(),
    method:
      "Reasons that ended in the 30 days before the run, replayed over their last 30 days before the end; live reasons over the last 30 days, as the control. At each daily read (06:30 UTC) the count is the reason's first 50 backers holding its side, rebuilt from Centaur's open and close events and current open positions. The warning fires when that count fell by a quarter and by 2 or more since the previous read, the rule the daily job runs. A reason is eligible once 2 or more backers held its side at some read.",
    caveats: [
      "Backers are the reason's backers today; someone who backed it earlier and was later removed is not counted.",
      `${truncated} reasons had more than 50 backers; like the daily job, only the first 50 are counted.`,
      `${missingClose} positions had an open but no close and are not open now; they are left out.`,
    ],
    summary,
    reconstruction: { ...check, note: "For live reasons: the rebuilt count of backers on the reason's side now, against the count Centaur's own thesis read reports now." },
    outcomes,
    centaurCalls: calls,
  }
  writeFileSync(new URL("../data/warning-backtest.json", import.meta.url), JSON.stringify(result, null, 1) + "\n")
  console.log(JSON.stringify({ summary, check, calls, truncated, missingClose, assets: byAsset.size }, null, 1))
}

await main()
