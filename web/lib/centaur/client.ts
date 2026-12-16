import "server-only"

import { after } from "next/server"

import { db, hasDatabase } from "../db"
import type { Asset, AssetTheses, ThesisDetail, TraderStats } from "./types"

const BASE = "https://api.centaur.io/v2"

export class CentaurError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message)
  }
}

function key(): string {
  const k = process.env.CENTAUR_API_KEY?.trim()
  if (!k) throw new CentaurError(503, "NO_KEY", "CENTAUR_API_KEY is not set on this server")
  return k
}

/**
 * One GET against Centaur v2. `revalidate` is the shared cache life in seconds:
 * theses are recomputed once a day, so an hour keeps every visitor inside the
 * key's 1,000 requests an hour. Pass 0 for a fresh read (the daily job).
 *
 * Cached reads also keep Centaur's last good answer in the database. When Centaur refuses the
 * key (401, 403), rate-limits it (429), fails (5xx) or cannot be reached, a page gets that answer
 * instead of an error. Fresh reads never fall back: the daily job must not record an old state.
 */
export async function centaurGet<T>(path: string, params: Record<string, string | number | undefined> = {}, revalidate = 3600): Promise<T> {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v))
  q.sort()
  const id = `${path}${q.size ? `?${q}` : ""}`
  try {
    const data = await fetchCentaur<T>(id, revalidate)
    if (revalidate > 0) rememberLater(id, data)
    return data
  } catch (err) {
    if (revalidate > 0 && err instanceof CentaurError && FALL_BACK.has(err.status)) {
      const kept = await recall<T>(id)
      if (kept !== undefined) {
        console.warn(`centaur: ${err.status} ${err.code} on ${path}; serving the answer kept at ${kept.at}`)
        return kept.data
      }
    }
    throw err
  }
}

async function fetchCentaur<T>(id: string, revalidate: number): Promise<T> {
  const init: RequestInit & { next?: { revalidate: number; tags?: string[] } } = {
    headers: { "x-api-key": key(), accept: "application/json" },
    ...(revalidate > 0 ? { next: { revalidate } } : { cache: "no-store" }),
  }
  let res: Response
  try {
    res = await fetch(`${BASE}${id}`, init)
  } catch (err) {
    throw new CentaurError(502, "NETWORK", `Centaur did not answer: ${(err as Error).message}`)
  }
  const body = (await res.json().catch(() => ({}))) as { success?: boolean; data?: T; error?: { code?: string; message?: string } }
  if (!res.ok || body.success === false) {
    throw new CentaurError(res.status, body.error?.code ?? "UPSTREAM", body.error?.message ?? `Centaur answered ${res.status}`)
  }
  return body.data as T
}

/** Statuses that say nothing about the request itself, so the last good answer still holds. */
const FALL_BACK = new Set([401, 403, 429, 500, 502, 503, 504])
const KEEP_EVERY_MS = 30 * 60_000
const keptAt = new Map<string, number>()

/** Save a good answer after the response is sent, at most every 30 minutes per read. */
function rememberLater(id: string, data: unknown) {
  if (!hasDatabase() || data === undefined) return
  const last = keptAt.get(id)
  if (last !== undefined && Date.now() - last < KEEP_EVERY_MS) return
  keptAt.set(id, Date.now())
  const save = () =>
    db()`INSERT INTO centaur_cache (id, data, fetched_at) VALUES (${id}, ${JSON.stringify(data)}::jsonb, now())
      ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, fetched_at = EXCLUDED.fetched_at
      WHERE centaur_cache.fetched_at < now() - interval '30 minutes'`.then(
      () => undefined,
      (err: Error) => console.warn(`centaur: could not keep ${id}: ${err.message}`)
    )
  try {
    after(save)
  } catch {
    // outside a request (a script or a test): nothing to defer to, and nothing needs it
    keptAt.delete(id)
  }
}

async function recall<T>(id: string): Promise<{ data: T; at: string } | undefined> {
  if (!hasDatabase()) return undefined
  try {
    const rows = await db()`SELECT data, fetched_at::text AS at FROM centaur_cache WHERE id = ${id}`
    return rows.length ? { data: rows[0].data as T, at: rows[0].at as string } : undefined
  } catch {
    return undefined
  }
}

/** An hour, not a day: Centaur retires and reclassifies assets, and a day-old list offers ones that no longer exist. */
export async function searchAssets(search: string): Promise<Asset[]> {
  const data = await centaurGet<{ results: Asset[] }>("/assets", { search, limit: 8 }, 3600)
  return data.results ?? []
}

export async function getAsset(id: number): Promise<Asset | null> {
  const data = await centaurGet<{ results: Asset[] }>("/assets", { assetIds: id }, 86400)
  return data.results?.find((a) => a.id === id) ?? null
}

export function assetTheses(assetId: number, ended = false, revalidate = 3600): Promise<AssetTheses> {
  return centaurGet<AssetTheses>(`/assets/${assetId}/theses`, { state: ended ? "ended" : undefined }, revalidate)
}

export function thesisDetail(id: number, backerLimit = 50, revalidate = 3600): Promise<ThesisDetail> {
  return centaurGet<ThesisDetail>(`/theses/${id}`, { backerLimit }, revalidate)
}

export async function traderStats(ids: number[]): Promise<TraderStats[]> {
  if (!ids.length) return []
  const data = await centaurGet<{ results: TraderStats[] }>("/traders/stats", { traderIds: [...new Set(ids)].sort((a, b) => a - b).join(",") }, 21600)
  return data.results ?? []
}

export interface Positioning {
  assetId: number
  openLongPositionsCount: number
  openShortPositionsCount: number
  distinctHoldersCount: number
  longPercentage: number
  shortPercentage: number
  dataComputedAt: string
}

/** Open long/short positions and distinct holders right now, one row per asset. */
export async function positioning(ids: number[]): Promise<Positioning[]> {
  if (!ids.length) return []
  const data = await centaurGet<{ results: Positioning[] }>("/assets/positioning", { assetIds: [...new Set(ids)].sort((a, b) => a - b).join(",") }, 900)
  return data.results ?? []
}

export async function assetsByIds(ids: number[]): Promise<Asset[]> {
  if (!ids.length) return []
  const data = await centaurGet<{ results: Asset[] }>("/assets", { assetIds: [...new Set(ids)].sort((a, b) => a - b).join(","), limit: 200 }, 86400)
  return data.results ?? []
}

export function topTheses(opts: { state: "live" | "ended"; assetClass?: string; side?: string; limit?: number }) {
  return centaurGet<{ theses: (import("./types").Thesis & { assetId: number })[] }>("/theses", { state: opts.state, assetClass: opts.assetClass, side: opts.side, limit: Math.min(opts.limit ?? 50, 50) }, 3600)
}

/** Ticker → asset, through Centaur's instrument directory (VOO and SPY both map to the S&P 500). */
export async function instrumentsByRefs(refs: string[]): Promise<{ ticker: string; assetId: number; name: string }[]> {
  if (!refs.length) return []
  const data = await centaurGet<{ results: { ticker: string; assetId: number; name: string }[] }>("/instruments", { instrumentRefs: refs.join(","), limit: 200 }, 86400)
  return data.results ?? []
}

export interface OpenPosition {
  id: number
  direction: "long" | "short"
  openAt: string
  openPrice: number | null
  currentPrice: number | null
  currentReturnPercentage: number | null
  quoteSymbol: string | null
  traderId: number
  assetId: number
}

/** Open positions on one asset (up to 200), with current marks and open returns. */
export async function openPositions(assetId: number): Promise<OpenPosition[]> {
  const data = await centaurGet<{ results: OpenPosition[] }>("/positions/open", { assetIds: assetId, limit: 200 }, 900)
  return data.results ?? []
}

export interface TradeEvent {
  id: number
  type: string
  direction: "long" | "short" | null
  price: number | null
  quoteSymbol: string | null
  timeOfEvent: string
  assumed: boolean
  autoGenerated: boolean
  positionId: number
  traderId: number
  assetId: number
}

/** Trade events for some traders since a time (fresh read, for the daily job). */
export async function traderEvents(traderIds: number[], since: string): Promise<TradeEvent[]> {
  if (!traderIds.length) return []
  const data = await centaurGet<{ results: TradeEvent[] }>("/events", { traderIds: traderIds.join(","), startTime: since, limit: 200 }, 0)
  return (data.results ?? []).filter((e) => !e.autoGenerated)
}

export interface TrendingRow {
  assetId: number
  direction: "long" | "short"
  traderCount: number
  currentPrice: number | null
  openReturnPercent: number | null
  netNow: number
  netBefore: number
  delta: number
}

export async function trending(windowDays = 7): Promise<TrendingRow[]> {
  const data = await centaurGet<{ results: TrendingRow[] }>("/signals/trending", { windowDays, limit: 30 }, 1800)
  return data.results ?? []
}

/** A trader's open positions across all assets. */
export async function traderOpenPositions(traderId: number): Promise<OpenPosition[]> {
  const data = await centaurGet<{ results: OpenPosition[] }>("/positions/open", { traderIds: traderId, limit: 100 }, 900)
  return data.results ?? []
}

/** A trader's recent trade events, newest first (cached for the page, not for alerts). */
export async function traderRecentEvents(traderId: number, days = 30): Promise<TradeEvent[]> {
  // Centaur wants a full ISO datetime; midnight UTC keeps the cache key stable through the day
  const since = `${new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10)}T00:00:00.000Z`
  const data = await centaurGet<{ results: TradeEvent[] }>("/events", { traderIds: traderId, startTime: since, limit: 100 }, 900)
  return (data.results ?? []).filter((e) => !e.autoGenerated).sort((a, b) => b.timeOfEvent.localeCompare(a.timeOfEvent))
}

export const FEEDBACK_CATEGORIES = ["wrong_side", "wrong_merge", "off_topic", "stale", "missing_thesis", "other"] as const
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]
export type Feedback = ({ thesisId: number; assetId?: never } | { assetId: number; thesisId?: never }) & { rating: "up" | "down"; category?: FeedbackCategory }

/** A holder's rating of a reason, or a missing reason on an asset, recorded at Centaur. Each call adds one record. */
export async function sendFeedback(f: Feedback): Promise<void> {
  let res: Response
  try {
    res = await fetch(`${BASE}/thesis-feedback`, {
      method: "POST",
      headers: { "x-api-key": key(), "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(f),
      cache: "no-store",
    })
  } catch (err) {
    throw new CentaurError(502, "NETWORK", `Centaur did not answer: ${(err as Error).message}`)
  }
  const body = (await res.json().catch(() => ({}))) as { success?: boolean; error?: { code?: string; message?: string } }
  if (!res.ok || body.success === false) {
    throw new CentaurError(res.status, body.error?.code ?? "UPSTREAM", body.error?.message ?? `Centaur answered ${res.status}`)
  }
}

export interface TraderHit {
  id: number
  name: string
  avatarUrl: string | null
  source: { platform: string; handle: string | null; displayName: string | null; profileUrl: string | null; avatarUrl: string | null; audienceCount: number | null } | null
}

/** Centaur's trader directory: matches a handle (with or without @) or a name. */
export async function searchTraders(search: string): Promise<TraderHit[]> {
  const data = await centaurGet<{ results: TraderHit[] }>("/traders", { search, limit: 6 }, 3600)
  return data.results ?? []
}

export interface ViewRow {
  id: number
  direction: "long" | "short" | null
  traderId: number
  assetId: number
  writtenAt: string
}

/** A trader's posted views over the last 90 days (Centaur's look-back limit), newest first. */
export async function traderViews(traderId: number): Promise<ViewRow[]> {
  const since = `${new Date(Date.now() - 89 * 86400_000).toISOString().slice(0, 10)}T00:00:00.000Z`
  const data = await centaurGet<{ results: ViewRow[] }>("/views", { traderIds: traderId, startTime: since, limit: 200 }, 3600)
  return data.results ?? []
}
