// "Check an account": the handle parser, the asset pick, the summary arithmetic, and both routes
// end to end with Centaur replaced by a small in-memory fake.
import { describe, expect, it, vi } from "vitest"

import { pickScanAssets, traderQuery, traderReasonLine, traderReasonSummary, type TraderReasonRow } from "@/lib/rules"

const row = (o: Partial<TraderReasonRow> & Pick<TraderReasonRow, "thesisId" | "assetId">): TraderReasonRow => ({
  title: `Reason ${o.thesisId}`,
  side: "long",
  horizon: "swing",
  wrongIf: "x",
  backerCount: 3,
  endReason: null,
  endAt: null,
  holding: "long",
  counts: true,
  lastVoicedAt: null,
  ...o,
})

describe("traderQuery", () => {
  it("reads handles with or without @, and profile links", () => {
    expect(traderQuery("@PeterLBrandt")).toBe("PeterLBrandt")
    expect(traderQuery("  PeterLBrandt ")).toBe("PeterLBrandt")
    expect(traderQuery("https://x.com/PeterLBrandt")).toBe("PeterLBrandt")
    expect(traderQuery("twitter.com/@PeterLBrandt/status/1")).toBe("PeterLBrandt")
    expect(traderQuery("https://mobile.x.com/aleabitoreddit?s=20")).toBe("aleabitoreddit")
  })
  it("keeps plain names and refuses junk", () => {
    expect(traderQuery("peter  brandt")).toBe("peter brandt")
    expect(traderQuery("a")).toBeNull()
    expect(traderQuery("")).toBeNull()
    expect(traderQuery("<script>alert(1)</script>")).toBeNull()
    expect(traderQuery("x".repeat(41))).toBeNull()
  })
})

describe("pickScanAssets", () => {
  it("puts held assets ahead of ones only posted about, and caps the count", () => {
    const open = [{ assetId: 9 }]
    const views = [{ assetId: 1 }, { assetId: 1 }, { assetId: 2 }, { assetId: 3 }, { assetId: 4 }, { assetId: 5 }, { assetId: 6 }]
    expect(pickScanAssets(open, views, 6)).toEqual([9, 1, 2, 3, 4, 5])
  })
  it("is empty for a trader with nothing", () => {
    expect(pickScanAssets([], [])).toEqual([])
  })
})

describe("traderReasonSummary", () => {
  const rows = [
    row({ thesisId: 1, assetId: 822, backerCount: 40 }),
    row({ thesisId: 2, assetId: 822, endReason: "invalidated", endAt: "2026-12-05T00:00:00Z" }), // held, but another live long on 822
    row({ thesisId: 3, assetId: 909, endReason: "invalidated", endAt: "2026-12-08T00:00:00Z" }), // held, nothing live on 909
    row({ thesisId: 4, assetId: 741, side: "short", holding: null, endReason: "invalidated", endAt: "2026-12-01T00:00:00Z" }), // not held
    row({ thesisId: 5, assetId: 1, holding: "short", endReason: "invalidated", endAt: "2026-12-02T00:00:00Z" }), // flipped
    row({ thesisId: 6, assetId: 1, endReason: "played_out", endAt: "2026-12-10T00:00:00Z" }),
    row({ thesisId: 7, assetId: 2, side: "both", endReason: "invalidated", endAt: "2026-12-03T00:00:00Z" }),
  ]
  const s = traderReasonSummary(rows)
  it("splits live from ended, newest ending first", () => {
    expect(s.live.map((r) => r.thesisId)).toEqual([1])
    expect(s.ended.map((r) => r.thesisId)).toEqual([6, 3, 2, 7, 5, 4])
  })
  it("counts proven wrong, still holding the argued side, and those with no live reason left", () => {
    expect(s.provenWrong).toBe(5)
    expect(s.stillHolding).toBe(2)
    expect(s.stillHoldingNoLiveReason).toBe(1)
    expect(s.noLiveReasonIds).toEqual([3])
  })
  it("never counts a flipped position or a both-sides reason as still holding", () => {
    expect(traderReasonSummary([rows[4], rows[6]]).stillHolding).toBe(0)
  })
  it("writes a plain share line", () => {
    expect(traderReasonLine("@PeterLBrandt", s)).toBe("@PeterLBrandt: 1 reason live, 5 proven wrong, still holding 2")
    expect(traderReasonLine("Serenity", traderReasonSummary([rows[0], rows[0]]))).toBe("Serenity: 2 reasons live, 0 proven wrong")
  })
})

// ---- routes ----------------------------------------------------------------

const T = (id: number, title: string, end: string | null, side: "long" | "short" = "long") => ({
  id,
  kind: "standard",
  side,
  title,
  statement: "",
  category: "",
  horizon: "swing",
  mustBeTrue: "",
  wrongIf: `wrong ${id}`,
  status: end ?? "active",
  importance: 1,
  backerCount: 5,
  firstVoicedAt: null,
  lastSupportAt: null,
  end: end ? { at: "2026-12-05T00:00:00Z", reason: end, reasonId: null, silenceDays: null } : null,
  debate: null,
})
const backer = (traderId: number, holding: "long" | "short" | null) => ({
  traderId,
  traderName: `T${traderId}`,
  muted: false,
  counts: true,
  weight: 1,
  firstVoicedAt: null,
  lastVoicedAt: "2026-12-04T00:00:00Z",
  holding: holding ? { positionId: 1, direction: holding, openedAt: "2026-11-01T00:00:00Z" } : null,
  reasonsTotal: 1,
  reasons: [],
})
const THESES: Record<number, ReturnType<typeof T> & { backers: ReturnType<typeof backer>[] }> = {
  10: { ...T(10, "Live NVDA reason", null), backers: [backer(7, "long")] },
  11: { ...T(11, "NVDA selloff reverses", "invalidated"), backers: [backer(7, "long"), backer(8, null)] },
  12: { ...T(12, "Someone else's", null), backers: [backer(8, "long")] },
  20: { ...T(20, "AST outperforms", "invalidated"), backers: [backer(7, "long")] },
}
const reads: string[] = []
const flaky = new Map<number, number>()

vi.mock("@/lib/centaur/client", async (orig) => {
  const real = await orig<typeof import("@/lib/centaur/client")>()
  return {
    ...real,
    searchTraders: vi.fn(async (q: string) => (q.toLowerCase().includes("brandt") ? [{ id: 1225, name: "Peter Brandt", avatarUrl: null, source: { platform: "X", handle: "PeterLBrandt", displayName: "x", profileUrl: null, avatarUrl: null, audienceCount: 1387413 } }] : [])),
    traderOpenPositions: vi.fn(async (id: number) => (id === 7 ? [{ assetId: 822 }] : [])),
    traderViews: vi.fn(async (id: number) => (id === 7 ? [{ assetId: 909 }] : [])),
    assetTheses: vi.fn(async (assetId: number, ended = false) => {
      reads.push(`${assetId}:${ended}`)
      const ids = assetId === 822 ? [10, 11, 12] : assetId === 909 ? [20] : []
      return { assetId, generation: null, theses: ids.map((i) => THESES[i]).filter((t) => Boolean(t.end) === ended) }
    }),
    thesisDetail: vi.fn(async (id: number) => {
      if (flaky.has(id)) {
        const left = flaky.get(id)!
        if (left > 0) {
          flaky.set(id, left - 1)
          throw new real.CentaurError(429, "RATE_LIMITED", "slow down")
        }
      }
      const { backers, ...thesis } = THESES[id]
      return { thesisId: id, generation: null, contextNote: null, thesis, backers: { items: backers, total: backers.length, returned: backers.length } }
    }),
    assetsByIds: vi.fn(async (ids: number[]) => ids.map((id) => ({ id, name: `Asset ${id}`, symbol: `A${id}`, logoUrl: null }))),
  }
})

const { GET: reasonsGet } = await import("@/app/api/traders/[id]/reasons/route")
const { GET: searchGet } = await import("@/app/api/traders/search/route")
const ctx = (id: string) => ({ params: Promise.resolve({ id }) })

describe("GET /api/traders/{id}/reasons", () => {
  it("keeps only the reasons this trader backs, and finds the one held after it was proven wrong", async () => {
    const res = await reasonsGet(new Request("http://x/api/traders/7/reasons"), ctx("7"))
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.scannedAssets).toBe(2)
    expect(body.live.map((r: { thesisId: number }) => r.thesisId)).toEqual([10])
    expect(body.ended.map((r: { thesisId: number }) => r.thesisId).sort()).toEqual([11, 20])
    expect(body.provenWrong).toBe(2)
    expect(body.stillHolding).toBe(2)
    expect(body.stillHoldingNoLiveReason).toBe(1)
    expect(body.noLiveReasonIds).toEqual([20])
    expect(body.ended[0].asset).toMatchObject({ symbol: expect.stringMatching(/^A/) })
    expect(res.headers.get("cache-control")).toContain("s-maxage=3600")
  })
  it("reads nothing for a trader with no positions or views", async () => {
    reads.length = 0
    const body = await (await reasonsGet(new Request("http://x"), ctx("99"))).json()
    expect(body).toMatchObject({ scannedAssets: 0, live: [], ended: [], provenWrong: 0, stillHolding: 0, unread: 0 })
    expect(reads).toEqual([])
  })
  it("retries a failed read once, and counts a reason Centaur never answered instead of dropping it quietly", async () => {
    flaky.set(20, 1)
    const once = await (await reasonsGet(new Request("http://x"), ctx("7"))).json()
    expect(once).toMatchObject({ unread: 0, provenWrong: 2 })
    flaky.set(20, 2)
    const res = await reasonsGet(new Request("http://x"), ctx("7"))
    const twice = await res.json()
    expect(twice).toMatchObject({ unread: 1, provenWrong: 1 })
    expect(res.headers.get("cache-control")).toBe("no-store")
    flaky.clear()
  })
  it("refuses a non-numeric id", async () => {
    expect((await reasonsGet(new Request("http://x"), ctx("abc"))).status).toBe(422)
  })
})

describe("GET /api/traders/search", () => {
  it("finds a handle typed with @", async () => {
    const res = await searchGet(new Request("http://x/api/traders/search?q=%40PeterLBrandt"))
    const body = await res.json()
    expect(body.query).toBe("PeterLBrandt")
    expect(body.results[0]).toMatchObject({ id: 1225, handle: "PeterLBrandt", audience: 1387413 })
  })
  it("refuses junk before asking Centaur", async () => {
    const res = await searchGet(new Request("http://x/api/traders/search?q=%3Cscript%3E"))
    expect(res.status).toBe(422)
  })
  it("answers an empty list for an account Centaur does not track", async () => {
    const body = await (await searchGet(new Request("http://x/api/traders/search?q=nobody_here"))).json()
    expect(body.results).toEqual([])
  })
})
