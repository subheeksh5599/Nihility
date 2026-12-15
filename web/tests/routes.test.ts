// Route handlers end to end with Centaur, the store and the database replaced by in-memory fakes.
import { createHmac } from "node:crypto"

import { beforeEach, describe, expect, it, vi } from "vitest"

const KEY = "A".repeat(43)
const pending: (() => Promise<void>)[] = []

// ---- fakes -----------------------------------------------------------------
const state = {
  holdings: [] as { assetId: number; symbol: string; name: string; logoUrl: string | null }[],
  notes: [] as { assetId: number; body: string; reviewOn: string | null }[],
  follows: [] as { traderId: number; traderName: string }[],
  settings: { digest: "changes", earlyWarnings: true, followMoves: true, hour: 9, tz: "UTC" } as Record<string, unknown>,
  events: new Set<string>(),
  notified: [] as string[],
  sql: [] as string[],
  feedbackClaims: new Set<string>(),
  feedbackSent: [] as unknown[],
  feedbackFails: false,
}
const ASSETS: Record<number, { id: number; name: string; symbol: string; logoUrl: null; assetClass: string; resolvedAssetClass: string }> = {}
for (const [id, symbol, name, cls] of [
  [1, "BTC", "Bitcoin", "crypto"],
  [822, "NVDA", "NVIDIA", "stocks"],
  [839, "SP500", "S&P 500", "indices"],
  [2047, "XAU", "Gold", "commodities"],
] as const)
  ASSETS[id] = { id, name, symbol, logoUrl: null, assetClass: cls, resolvedAssetClass: cls }

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), after: (fn: () => Promise<void>) => pending.push(fn) }))

vi.mock("@/lib/centaur/client", async (orig) => {
  const real = await orig<typeof import("@/lib/centaur/client")>()
  return {
    ...real,
    instrumentsByRefs: vi.fn(async (refs: string[]) =>
      refs.flatMap((r) => Object.values(ASSETS).filter((a) => a.symbol === r).map((a) => ({ ticker: a.symbol, assetId: a.id, name: a.name })))
    ),
    searchAssets: vi.fn(async (q: string) => Object.values(ASSETS).filter((a) => a.name.toLowerCase().includes(q.toLowerCase()) || a.symbol === q.toUpperCase())),
    assetsByIds: vi.fn(async (ids: number[]) => ids.map((i) => ASSETS[i]).filter(Boolean)),
    traderStats: vi.fn(async (ids: number[]) => ids.filter((i) => i < 9000).map((i) => ({ traderId: i, source: { displayName: `Trader ${i}` } }))),
    sendFeedback: vi.fn(async (f: unknown) => {
      if (state.feedbackFails) throw new real.CentaurError(503, "DOWN", "Centaur is down")
      state.feedbackSent.push(f)
    }),
  }
})

vi.mock("@/lib/store", () => ({
  ensureProfile: vi.fn(async () => "p1"),
  profileView: vi.fn(async () => ({
    holdings: state.holdings.map((h) => ({ ...h, addedAt: "2026-12-12T00:00:00Z" })),
    adoptions: [],
    telegram: { linked: false, username: null, linkedAt: null },
    settings: state.settings,
    notes: state.notes.map((n) => ({ ...n, updatedAt: "2026-12-12T00:00:00Z" })),
    follows: state.follows.map((f) => ({ ...f, followedAt: "2026-12-12T00:00:00Z" })),
  })),
  addHolding: vi.fn(async (_id: string, h: (typeof state.holdings)[number]) => void state.holdings.push(h)),
  saveSettings: vi.fn(async (_id: string, v: typeof state.settings) => void (state.settings = v)),
  saveNote: vi.fn(async (_id: string, assetId: number, body: string, reviewOn: string | null) => {
    state.notes = state.notes.filter((n) => n.assetId !== assetId)
    if (body.trim()) state.notes.push({ assetId, body, reviewOn })
  }),
  follow: vi.fn(async (_id: string, traderId: number, traderName: string) => void state.follows.push({ traderId, traderName })),
  unfollow: vi.fn(async (_id: string, traderId: number) => void (state.follows = state.follows.filter((f) => f.traderId !== traderId))),
  claimFeedback: vi.fn(async (_id: string, target: string) => {
    if (state.feedbackClaims.has(target)) return false
    state.feedbackClaims.add(target)
    return true
  }),
  releaseFeedback: vi.fn(async (_id: string, target: string) => void state.feedbackClaims.delete(target)),
}))

vi.mock("@/lib/db", async (orig) => {
  const real = await orig<typeof import("@/lib/db")>()
  const sql = (strings: TemplateStringsArray) => {
    state.sql.push(strings.join("?"))
    return Promise.resolve([])
  }
  return { ...real, db: () => sql }
})

vi.mock("@/lib/alerts", () => ({
  recordEvent: vi.fn(async (e: { id: string }) => {
    if (state.events.has(e.id)) return false
    state.events.add(e.id)
    return true
  }),
  notifyAdopters: vi.fn(async (e: { id: string }) => {
    state.notified.push(e.id)
    return { sent: 1, failed: 0, skipped: 0 }
  }),
}))

const { POST: importPost } = await import("@/app/api/me/holdings/import/route")
const { PUT: notesPut } = await import("@/app/api/me/notes/route")
const { PUT: settingsPut } = await import("@/app/api/me/settings/route")
const { POST: followPost, DELETE: followDelete } = await import("@/app/api/me/follows/route")
const { GET: searchGet } = await import("@/app/api/assets/search/route")
const { GET: exploreGet } = await import("@/app/api/explore/route")
const { POST: webhookPost } = await import("@/app/api/centaur/webhook/route")
const { GET: cronGet } = await import("@/app/api/cron/daily/route")
const { POST: feedbackPost } = await import("@/app/api/me/feedback/route")

const req = (url: string, init: RequestInit & { key?: string | null } = {}) => {
  const headers = new Headers(init.headers)
  if (init.key !== null) headers.set("x-nihility-key", init.key ?? KEY)
  return new Request(`http://t${url}`, { ...init, headers })
}
const body = async (r: Response) => ({ status: r.status, json: (await r.json()) as Record<string, unknown> & { code?: string } })

beforeEach(() => {
  state.holdings = []
  state.notes = []
  state.follows = []
  state.settings = { digest: "changes", earlyWarnings: true, followMoves: true, hour: 9, tz: "UTC" }
  state.events.clear()
  state.notified = []
  state.sql = []
  state.feedbackClaims.clear()
  state.feedbackSent = []
  state.feedbackFails = false
  pending.length = 0
})

// ---- import ----------------------------------------------------------------
describe("POST /api/me/holdings/import", () => {
  it("adds listed tickers and reads fund tickers as the asset they track", async () => {
    const r = await body(await importPost(req("/api/me/holdings/import", { method: "POST", body: JSON.stringify({ text: "NVDA, VOO, GLD, ZZZZ" }) })))
    expect(r.status).toBe(200)
    expect(r.json.added).toEqual(["NVDA", "SP500", "XAU"])
    expect(r.json.viaFund).toEqual(["VOO as the S&P 500", "GLD as the gold"])
    expect(r.json.unmatched).toEqual(["ZZZZ"])
  })
  it("reads the symbol column of a broker CSV", async () => {
    const r = await body(await importPost(req("/x", { method: "POST", body: JSON.stringify({ text: "Account,Symbol,Qty\nA,BTC,1\nA,SPY,2" }) })))
    expect(r.json.added).toEqual(["BTC", "SP500"])
  })
  it("does not add a holding twice when two tickers map to one asset", async () => {
    const r = await body(await importPost(req("/x", { method: "POST", body: JSON.stringify({ text: "VOO SPY IVV" }) })))
    expect(r.json.added).toEqual(["SP500"])
    expect(state.holdings).toHaveLength(1)
  })
  it("skips assets already held", async () => {
    state.holdings.push({ assetId: 822, symbol: "NVDA", name: "NVIDIA", logoUrl: null })
    const r = await body(await importPost(req("/x", { method: "POST", body: JSON.stringify({ text: "NVDA BTC" }) })))
    expect(r.json.added).toEqual(["BTC"])
  })
  it("stops at 30 holdings", async () => {
    for (let i = 0; i < 30; i++) state.holdings.push({ assetId: 5000 + i, symbol: `X${i}`, name: `X${i}`, logoUrl: null })
    const r = await body(await importPost(req("/x", { method: "POST", body: JSON.stringify({ text: "BTC" }) })))
    expect(r.json.added).toEqual([])
    expect(r.json.skipped).toMatch(/maximum of 30/)
  })
  it.each([
    [{ text: "" }, 422, "EMPTY"],
    [{ text: 42 }, 422, "EMPTY"],
    [{ text: "!!! ???" }, 422, "NO_TICKERS"],
  ])("refuses %j with %i %s", async (payload, status, code) => {
    const r = await body(await importPost(req("/x", { method: "POST", body: JSON.stringify(payload) })))
    expect([r.status, r.json.code]).toEqual([status, code])
  })
  it("refuses a missing key, a bad key and broken JSON", async () => {
    expect((await importPost(req("/x", { method: "POST", body: "{}", key: null }))).status).toBe(401)
    expect((await importPost(req("/x", { method: "POST", body: "{}", key: "short" }))).status).toBe(401)
    expect((await body(await importPost(req("/x", { method: "POST", body: "{nope" })))).json.code).toBe("BAD_JSON")
  })
  it("refuses a body over 64 KB", async () => {
    expect((await importPost(req("/x", { method: "POST", body: JSON.stringify({ text: "A ".repeat(40_000) }) }))).status).toBe(413)
  })
})

// ---- notes -----------------------------------------------------------------
describe("PUT /api/me/notes", () => {
  beforeEach(() => void state.holdings.push({ assetId: 822, symbol: "NVDA", name: "NVIDIA", logoUrl: null }))
  const put = (b: unknown) => notesPut(req("/x", { method: "PUT", body: JSON.stringify(b) })).then(body)
  it("saves a note with a review date and deletes it with an empty body", async () => {
    expect((await put({ assetId: 822, body: "Datacenter demand", reviewOn: "2099-01-15" })).json.notes).toEqual([
      { assetId: 822, body: "Datacenter demand", reviewOn: "2099-01-15", updatedAt: "2026-12-12T00:00:00Z" },
    ])
    expect((await put({ assetId: 822, body: "" })).json.notes).toEqual([])
  })
  it.each([
    [{ assetId: "x", body: "a" }, "BAD_ID"],
    [{ assetId: 822, body: 5 }, "BAD_BODY"],
    [{ assetId: 822, body: "a".repeat(2001) }, "BAD_BODY"],
    [{ assetId: 822, body: "a", reviewOn: "2020-01-01" }, "BAD_DATE"],
    [{ assetId: 822, body: "a", reviewOn: "15/01/2099" }, "BAD_DATE"],
    [{ assetId: 1, body: "a" }, "NOT_HELD"],
  ])("refuses %j with %s", async (b, code) => {
    const r = await put(b)
    expect([r.status, r.json.code]).toEqual([422, code])
  })
})

// ---- settings --------------------------------------------------------------
describe("PUT /api/me/settings", () => {
  const put = (b: unknown) => settingsPut(req("/x", { method: "PUT", body: JSON.stringify(b) })).then(body)
  const ok = { digest: "changes", earlyWarnings: true, followMoves: true, hour: 9, tz: "Asia/Kolkata" }
  it("saves each round-up mode with the holder's hour and time zone", async () => {
    for (const digest of ["changes", "weekly", "off"]) {
      expect((await put({ ...ok, digest, hour: 21 })).json.settings).toEqual({ ...ok, digest, hour: 21 })
    }
  })
  it.each([
    [{ ...ok, digest: "daily" }, "BAD_DIGEST"],
    [{ ...ok, digest: "hourly" }, "BAD_DIGEST"],
    [{ ...ok, earlyWarnings: "yes" }, "BAD_FLAGS"],
    [{ ...ok, followMoves: undefined }, "BAD_FLAGS"],
    [{ ...ok, hour: 24 }, "BAD_HOUR"],
    [{ ...ok, hour: -1 }, "BAD_HOUR"],
    [{ ...ok, hour: 9.5 }, "BAD_HOUR"],
    [{ ...ok, hour: "9" }, "BAD_HOUR"],
    [{ ...ok, tz: "Mars/Olympus" }, "BAD_TZ"],
    [{ ...ok, tz: 5 }, "BAD_TZ"],
  ])("refuses %j with %s", async (b, code) => {
    expect((await put(b)).json.code).toBe(code)
  })
})

// ---- follows ---------------------------------------------------------------
describe("/api/me/follows", () => {
  it("follows a trader by id with Centaur's display name, then unfollows", async () => {
    const f = await body(await followPost(req("/x", { method: "POST", body: JSON.stringify({ traderId: 2281 }) })))
    expect(f.json.follows).toEqual([{ traderId: 2281, traderName: "Trader 2281", followedAt: "2026-12-12T00:00:00Z" }])
    const u = await body(await followDelete(req("/x?traderId=2281", { method: "DELETE" })))
    expect(u.json.follows).toEqual([])
  })
  it("answers 404 for an unknown trader and 422 for a bad id", async () => {
    expect((await followPost(req("/x", { method: "POST", body: JSON.stringify({ traderId: 9999 }) }))).status).toBe(404)
    expect((await followPost(req("/x", { method: "POST", body: JSON.stringify({ traderId: -1 }) }))).status).toBe(422)
    expect((await followDelete(req("/x?traderId=abc", { method: "DELETE" }))).status).toBe(422)
  })
  it("caps follows at 20", async () => {
    for (let i = 0; i < 20; i++) state.follows.push({ traderId: i, traderName: `T${i}` })
    expect((await body(await followPost(req("/x", { method: "POST", body: JSON.stringify({ traderId: 77 }) })))).json.code).toBe("TOO_MANY")
  })
})

// ---- feedback to Centaur ---------------------------------------------------
describe("POST /api/me/feedback", () => {
  const send = (b: unknown) => feedbackPost(req("/x", { method: "POST", body: JSON.stringify(b) })).then(body)
  it("passes a rating on a reason to Centaur, once a day", async () => {
    expect((await send({ thesisId: 7251, rating: "down", category: "stale" })).json).toEqual({ recorded: true })
    expect(state.feedbackSent).toEqual([{ thesisId: 7251, rating: "down", category: "stale" }])
    const again = await send({ thesisId: 7251, rating: "up" })
    expect([again.status, again.json.code]).toEqual([429, "ALREADY_SENT"])
    expect(state.feedbackSent.length).toBe(1)
  })
  it("reports a missing reason only on a holding, and only as missing", async () => {
    expect((await send({ assetId: 822, rating: "down", category: "missing_thesis" })).json.code).toBe("NOT_HELD")
    state.holdings.push({ assetId: 822, symbol: "NVDA", name: "NVIDIA", logoUrl: null })
    expect((await send({ assetId: 822, rating: "up" })).json.code).toBe("BAD_RATING")
    expect((await send({ assetId: 822, rating: "down", category: "missing_thesis" })).json).toEqual({ recorded: true })
    expect(state.feedbackSent).toEqual([{ assetId: 822, rating: "down", category: "missing_thesis" }])
  })
  it.each([
    [{ rating: "up" }, "BAD_TARGET"],
    [{ thesisId: 1, assetId: 1, rating: "up" }, "BAD_TARGET"],
    [{ thesisId: "7251", rating: "up" }, "BAD_TARGET"],
    [{ thesisId: 1.5, rating: "up" }, "BAD_TARGET"],
    [{ thesisId: 0, rating: "up" }, "BAD_TARGET"],
    [{ thesisId: 1, rating: "meh" }, "BAD_RATING"],
    [{ thesisId: 1, rating: "down", category: "spam" }, "BAD_CATEGORY"],
    [{ thesisId: 1, rating: "down", category: "missing_thesis" }, "BAD_CATEGORY"],
  ])("refuses %j with %s and sends nothing", async (b, code) => {
    expect((await send(b)).json.code).toBe(code)
    expect(state.feedbackSent).toEqual([])
  })
  it("gives the day's claim back when Centaur does not record it", async () => {
    state.feedbackFails = true
    expect((await send({ thesisId: 9, rating: "up" })).status).toBe(502)
    state.feedbackFails = false
    expect((await send({ thesisId: 9, rating: "up" })).json).toEqual({ recorded: true })
  })
  it("needs the browser key", async () => {
    expect((await feedbackPost(req("/x", { method: "POST", body: "{}", key: null }))).status).toBe(401)
  })
})

// ---- search and explore ----------------------------------------------------
describe("GET /api/assets/search", () => {
  it("leads with the tracked asset for a fund ticker and labels it", async () => {
    const r = await body(await searchGet(req("/api/assets/search?q=voo", { key: null })))
    expect((r.json as unknown as { symbol: string; via: string | null }[])[0]).toMatchObject({ symbol: "SP500", via: "VOO" })
  })
  it("returns plain matches with via null", async () => {
    const r = (await (await searchGet(req("/api/assets/search?q=nvidia", { key: null }))).json()) as { symbol: string; via: string | null }[]
    expect(r).toEqual([expect.objectContaining({ symbol: "NVDA", via: null })])
  })
  it("refuses an empty or over-long query", async () => {
    expect((await searchGet(req("/api/assets/search?q=", { key: null }))).status).toBe(422)
    expect((await searchGet(req(`/api/assets/search?q=${"a".repeat(41)}`, { key: null }))).status).toBe(422)
  })
})

describe("GET /api/explore", () => {
  it("refuses an unknown market", async () => {
    expect((await body(await exploreGet(req("/api/explore?class=bonds", { key: null })))).json.code).toBe("BAD_CLASS")
  })
})

// ---- webhook ---------------------------------------------------------------
describe("POST /api/centaur/webhook", () => {
  const SECRET = "whsec_test"
  const sign = (raw: string, t = Math.floor(Date.now() / 1000), secret = SECRET) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex")}`
  const ended = JSON.stringify({ id: "evt_1", type: "thesis.ended", data: { id: 7251, assetId: 1, side: "long", title: "T", end: { at: "2026-12-12T00:00:00Z", reason: "invalidated" } } })
  const post = (raw: string, header: string | null) =>
    webhookPost(new Request("http://t/api/centaur/webhook", { method: "POST", body: raw, headers: header ? { "centaur-signature": header } : {} }))

  beforeEach(() => void (process.env.CENTAUR_WEBHOOK_SECRET = SECRET))

  it("accepts a signed end, records it once and notifies after the response", async () => {
    const r = await post(ended, sign(ended))
    expect(r.status).toBe(200)
    expect(pending).toHaveLength(1)
    await pending[0]()
    expect(state.notified).toEqual(["evt_1"])
    expect((await (await post(ended, sign(ended))).json()).duplicate).toBe(true)
  })
  it("refuses unsigned, wrongly signed, stale and tampered deliveries", async () => {
    expect((await post(ended, null)).status).toBe(401)
    expect((await post(ended, sign(ended, undefined, "whsec_other"))).status).toBe(401)
    expect((await post(ended, sign(ended, Math.floor(Date.now() / 1000) - 301))).status).toBe(401)
    expect((await post(ended.replace("invalidated", "played_out"), sign(ended))).status).toBe(401)
  })
  it("answers 503 when no secret is configured", async () => {
    delete process.env.CENTAUR_WEBHOOK_SECRET
    expect((await post(ended, sign(ended))).status).toBe(503)
  })
  it("acknowledges test deliveries without notifying", async () => {
    const raw = JSON.stringify({ id: "evt_t", type: "thesis.ended", test: true })
    expect((await post(raw, sign(raw))).status).toBe(200)
    expect(pending).toHaveLength(0)
  })
  it("refuses a signed body without an id", async () => {
    const raw = JSON.stringify({ type: "thesis.ended" })
    expect((await body(await post(raw, sign(raw)))).json.code).toBe("NO_ID")
  })
})

// ---- cron ------------------------------------------------------------------
describe("GET /api/cron/daily", () => {
  it("refuses a missing or wrong bearer", async () => {
    process.env.CRON_SECRET = "s3cret-value"
    expect((await cronGet(new Request("http://t/api/cron/daily"))).status).toBe(401)
    expect((await cronGet(new Request("http://t/api/cron/daily", { headers: { authorization: "Bearer nope" } }))).status).toBe(401)
  })
})
