// Centaur's last good answer is kept and served when Centaur refuses, rate-limits or fails.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const kept = new Map<string, { data: unknown; at: string }>()
const deferred: (() => Promise<unknown>)[] = []

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: (fn: () => Promise<unknown>) => void deferred.push(fn) }))
vi.mock("@/lib/db", async (orig) => {
  const real = await orig<typeof import("@/lib/db")>()
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const q = strings.join("?")
    if (q.startsWith("INSERT INTO centaur_cache")) {
      kept.set(values[0] as string, { data: JSON.parse(values[1] as string), at: "2026-12-14 06:30:00+00" })
      return Promise.resolve([])
    }
    if (q.startsWith("SELECT data")) {
      const k = kept.get(values[0] as string)
      return Promise.resolve(k ? [{ data: k.data, at: k.at }] : [])
    }
    return Promise.reject(new Error(`unexpected query: ${q}`))
  }
  return { ...real, db: () => sql, hasDatabase: () => true }
})

const { centaurGet, CentaurError } = await import("@/lib/centaur/client")

let replies: (() => Response)[] = []
const json = (status: number, body: unknown) => () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
const urls: string[] = []

beforeEach(() => {
  kept.clear()
  deferred.length = 0
  urls.length = 0
  replies = []
  vi.stubEnv("CENTAUR_API_KEY", "pa_test")
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      urls.push(url)
      const next = replies.shift()
      if (!next) throw new TypeError("fetch failed")
      return next()
    })
  )
  vi.spyOn(console, "warn").mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const runDeferred = async () => {
  for (const fn of deferred.splice(0)) await fn()
}

describe("centaurGet", () => {
  it("returns the data, and keeps it after the response, under the path and sorted query", async () => {
    replies = [json(200, { success: true, data: { n: 1 } })]
    expect(await centaurGet("/theses", { state: "live", limit: 50 }, 120)).toEqual({ n: 1 })
    expect(urls[0]).toBe("https://api.centaur.io/v2/theses?limit=50&state=live")
    expect(kept.size).toBe(0)
    await runDeferred()
    expect([...kept.keys()]).toEqual(["/theses?limit=50&state=live"])
  })

  it.each([401, 403, 429, 500, 503])("serves the kept answer when Centaur answers %i", async (status) => {
    replies = [json(200, { success: true, data: { n: 1 } })]
    // a path per case: the half-hour save throttle is per server, so it outlives one case
    await centaurGet(`/assets/${status}/theses`, {}, 60)
    await runDeferred()
    replies = [json(status, { success: false, error: { code: "X", message: "no" } })]
    expect(await centaurGet(`/assets/${status}/theses`, {}, 60)).toEqual({ n: 1 })
  })

  it("serves the kept answer when Centaur cannot be reached or the key is gone", async () => {
    replies = [json(200, { success: true, data: { n: 2 } })]
    await centaurGet("/x", {}, 60)
    await runDeferred()
    expect(await centaurGet("/x", {}, 60)).toEqual({ n: 2 })
    vi.stubEnv("CENTAUR_API_KEY", "")
    expect(await centaurGet("/x", {}, 60)).toEqual({ n: 2 })
  })

  it("still fails on a bad request, even with an answer kept", async () => {
    replies = [json(200, { success: true, data: { n: 3 } })]
    await centaurGet("/y", {}, 60)
    await runDeferred()
    replies = [json(422, { success: false, error: { code: "VALIDATION_ERROR", message: "limit too big" } })]
    await expect(centaurGet("/y", {}, 60)).rejects.toMatchObject({ status: 422, code: "VALIDATION_ERROR" })
  })

  it("fails with Centaur's error when nothing was kept", async () => {
    replies = [json(429, { success: false, error: { code: "RATE_LIMITED", message: "used up" } })]
    const err = await centaurGet("/z", {}, 60).catch((e) => e)
    expect(err).toBeInstanceOf(CentaurError)
    expect(err).toMatchObject({ status: 429, code: "RATE_LIMITED" })
  })

  it("a fresh read (the daily job) never falls back and is never kept", async () => {
    replies = [json(200, { success: true, data: { n: 4 } })]
    await centaurGet("/theses/1", {}, 60)
    await runDeferred()
    replies = [json(200, { success: true, data: { n: 5 } })]
    expect(await centaurGet("/theses/1", {}, 0)).toEqual({ n: 5 })
    expect(deferred).toEqual([])
    replies = [json(503, { success: false, error: { code: "DOWN", message: "down" } })]
    await expect(centaurGet("/theses/1", {}, 0)).rejects.toMatchObject({ status: 503 })
  })

  it("keeps a read at most once per half hour per server", async () => {
    replies = [json(200, { success: true, data: { n: 1 } }), json(200, { success: true, data: { n: 1 } })]
    await centaurGet("/w", {}, 60)
    await centaurGet("/w", {}, 60)
    expect(deferred.length).toBe(1)
  })
})
