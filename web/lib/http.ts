import "server-only"

import { NextResponse } from "next/server"

import { CentaurError } from "./centaur/client"
import { NoDatabase, isKeyShaped, profileIdFor } from "./db"
import { ensureProfile } from "./store"

export function fail(status: number, code: string, error: string) {
  return NextResponse.json({ error, code }, { status })
}

/** Map thrown errors to a plain JSON answer the UI can show as is. */
export function fromError(err: unknown) {
  if (err instanceof CentaurError) {
    if (err.status === 429) return fail(429, "RATE_LIMITED", "Centaur's hourly read allowance is used up. Reads come back within the hour.")
    if (err.code === "NO_KEY") return fail(503, err.code, err.message)
    return fail(err.status >= 500 ? 502 : err.status, err.code, err.message)
  }
  if (err instanceof NoDatabase) return fail(503, "NO_DATABASE", err.message)
  console.error(err)
  return fail(500, "INTERNAL", "Something failed on the server. Try again.")
}

export function intParam(v: string | null | undefined): number | null {
  if (!v || !/^\d{1,9}$/.test(v)) return null
  return Number(v)
}

/** The visitor's key travels in `x-nihility-key`. Returns the profile id or a 401 response. */
export async function requireProfile(req: Request): Promise<string | NextResponse> {
  const key = req.headers.get("x-nihility-key")
  if (!isKeyShaped(key)) return fail(401, "NO_KEY", "Missing or malformed x-nihility-key")
  return ensureProfile(key)
}

/** For reads: the profile id for this key without creating a row, so a page left open after a delete leaves nothing behind. */
export function readProfileId(req: Request): string | NextResponse {
  const key = req.headers.get("x-nihility-key")
  if (!isKeyShaped(key)) return fail(401, "NO_KEY", "Missing or malformed x-nihility-key")
  return profileIdFor(key)
}

export async function readJson<T>(req: Request, maxBytes = 8192): Promise<T | NextResponse> {
  const text = await req.text()
  if (text.length > maxBytes) return fail(413, "TOO_LARGE", "Body too large")
  try {
    return JSON.parse(text) as T
  } catch {
    return fail(400, "BAD_JSON", "Body is not JSON")
  }
}

export const cacheFor = (seconds: number) => ({ "cache-control": `public, s-maxage=${seconds}, stale-while-revalidate=${seconds * 4}` })
