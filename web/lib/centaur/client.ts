import "server-only"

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
 */
export async function centaurGet<T>(path: string, params: Record<string, string | number | undefined> = {}, revalidate = 3600): Promise<T> {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v))
  const url = `${BASE}${path}${q.size ? `?${q}` : ""}`
  const init: RequestInit & { next?: { revalidate: number; tags?: string[] } } = {
    headers: { "x-api-key": key(), accept: "application/json" },
    ...(revalidate > 0 ? { next: { revalidate } } : { cache: "no-store" }),
  }
  let res: Response
  try {
    res = await fetch(url, init)
  } catch (err) {
    throw new CentaurError(502, "NETWORK", `Centaur did not answer: ${(err as Error).message}`)
  }
  const body = (await res.json().catch(() => ({}))) as { success?: boolean; data?: T; error?: { code?: string; message?: string } }
  if (!res.ok || body.success === false) {
    throw new CentaurError(res.status, body.error?.code ?? "UPSTREAM", body.error?.message ?? `Centaur answered ${res.status}`)
  }
  return body.data as T
}

export async function searchAssets(search: string): Promise<Asset[]> {
  const data = await centaurGet<{ results: Asset[] }>("/assets", { search, limit: 8 }, 86400)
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
