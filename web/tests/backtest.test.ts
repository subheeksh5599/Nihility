import { describe, expect, it } from "vitest"

import { holdersAt, median, outcome, readTimes, replay, spansFrom, summarize, type TradeEventLite } from "@/lib/backtest"

const ev = (positionId: number, traderId: number, type: string, at: string, direction: "long" | "short" = "long"): TradeEventLite => ({ positionId, traderId, type, direction, timeOfEvent: at })
const T = (s: string) => Date.parse(s)

describe("spansFrom", () => {
  it("pairs an open with its close", () => {
    const { spans, missingClose } = spansFrom([ev(1, 7, "open", "2026-11-01T00:00:00Z"), ev(1, 7, "close", "2026-11-05T00:00:00Z")], [])
    expect(missingClose).toBe(0)
    expect(spans).toEqual([{ traderId: 7, direction: "long", openAt: T("2026-11-01T00:00:00Z"), closeAt: T("2026-11-05T00:00:00Z") }])
  })
  it("a close with no open was held from before the data starts", () => {
    expect(spansFrom([ev(2, 7, "close", "2026-11-05T00:00:00Z")], []).spans[0].openAt).toBe(-Infinity)
  })
  it("a position still open never closes, and takes its open time from the open list", () => {
    const { spans } = spansFrom([], [{ id: 3, traderId: 9, direction: "short", openAt: "2026-08-01T00:00:00Z" }])
    expect(spans).toEqual([{ traderId: 9, direction: "short", openAt: T("2026-08-01T00:00:00Z"), closeAt: Infinity }])
  })
  it("leaves out a position whose close is missing, and counts it", () => {
    const r = spansFrom([ev(4, 7, "open", "2026-11-01T00:00:00Z")], [])
    expect(r.spans).toEqual([])
    expect(r.missingClose).toBe(1)
  })
  it("ignores increases and decreases, and unreadable times", () => {
    const r = spansFrom([ev(5, 7, "increase", "2026-11-01T00:00:00Z"), ev(6, 7, "close", "not a date")], [])
    expect(r).toEqual({ spans: [], missingClose: 0 })
  })
})

describe("holdersAt", () => {
  const spans = spansFrom(
    [
      ev(1, 1, "open", "2026-11-01T00:00:00Z"),
      ev(2, 1, "open", "2026-11-02T00:00:00Z"),
      ev(3, 2, "open", "2026-11-01T00:00:00Z", "short"),
      ev(4, 3, "open", "2026-11-01T00:00:00Z"),
      ev(4, 3, "close", "2026-11-03T00:00:00Z"),
    ],
    [
      { id: 1, traderId: 1, direction: "long", openAt: "2026-11-01T00:00:00Z" },
      { id: 2, traderId: 1, direction: "long", openAt: "2026-11-02T00:00:00Z" },
      { id: 3, traderId: 2, direction: "short", openAt: "2026-11-01T00:00:00Z" },
    ]
  ).spans
  it("counts each backer once, only on the reason's side, only while open", () => {
    const backers = new Set([1, 2, 3])
    expect(holdersAt(spans, backers, "long", T("2026-11-02T12:00:00Z"))).toBe(2)
    expect(holdersAt(spans, backers, "long", T("2026-11-03T00:00:00Z"))).toBe(1)
    expect(holdersAt(spans, backers, "short", T("2026-11-02T12:00:00Z"))).toBe(1)
  })
  it("counts only the reason's backers", () => {
    expect(holdersAt(spans, new Set([2, 3]), "long", T("2026-11-02T12:00:00Z"))).toBe(1)
  })
})

describe("readTimes", () => {
  it("reads at 06:30 UTC strictly inside the window", () => {
    expect(readTimes(T("2026-11-01T06:30:00Z"), T("2026-11-03T06:30:00Z")).map((t) => new Date(t).toISOString())).toEqual(["2026-11-02T06:30:00.000Z"])
    expect(readTimes(T("2026-11-01T00:00:00Z"), T("2026-11-02T07:00:00Z")).length).toBe(2)
  })
})

describe("replay and outcome", () => {
  // 8 backers hold long, then 4 close between the reads of 3 and 4 Nov; the reason ends on 10 Nov
  const backers = new Set([1, 2, 3, 4, 5, 6, 7, 8])
  const events = [...backers].flatMap((id) => [ev(id, id, "open", "2026-10-20T00:00:00Z"), ...(id <= 4 ? [ev(id, id, "close", "2026-11-03T12:00:00Z")] : [])])
  const open = [5, 6, 7, 8].map((id) => ({ id, traderId: id, direction: "long" as const, openAt: "2026-10-20T00:00:00Z" }))
  const { spans } = spansFrom(events, open)
  const end = T("2026-11-10T00:00:00Z")
  const r = replay(spans, backers, "long", T("2026-11-01T00:00:00Z"), end)

  it("fires on the first read after a quarter of the side, and 2 or more, left", () => {
    expect(r.holders.slice(0, 4)).toEqual([8, 8, 8, 4])
    expect(r.fires.map((t) => new Date(t).toISOString())).toEqual(["2026-11-04T06:30:00.000Z"])
  })
  it("reports whole days of warning before the end", () => {
    expect(outcome(1, "proven wrong", r, end)).toEqual({ thesisId: 1, group: "proven wrong", fired: true, leadDays: 5, peakHolders: 8 })
  })
  it("does not fire on a drop of one, or on a drop under a quarter", () => {
    const one = spansFrom([ev(1, 1, "open", "2026-10-01T00:00:00Z"), ev(1, 1, "close", "2026-11-03T12:00:00Z"), ev(2, 2, "open", "2026-10-01T00:00:00Z"), ev(2, 2, "close", "2026-11-09T00:00:00Z")], []).spans
    expect(replay(one, new Set([1, 2]), "long", T("2026-11-01T00:00:00Z"), end).fires).toEqual([])
    const nine = [...Array(9).keys()].map((i) => ev(i, i, "open", "2026-10-01T00:00:00Z")).concat([ev(0, 0, "close", "2026-11-03T12:00:00Z"), ev(1, 1, "close", "2026-11-03T12:00:00Z")])
    const openNine = [...Array(9).keys()].slice(2).map((i) => ({ id: i, traderId: i, direction: "long" as const, openAt: "2026-10-01T00:00:00Z" }))
    expect(replay(spansFrom(nine, openNine).spans, new Set([...Array(9).keys()]), "long", T("2026-11-01T00:00:00Z"), end).fires).toEqual([])
  })
  it("a live reason has no lead time", () => {
    expect(outcome(2, "live", r, null).leadDays).toBeNull()
  })
})

describe("summarize", () => {
  it("rates only reasons that ever had 2 on their side, with the median lead", () => {
    const s = summarize([
      { thesisId: 1, group: "a", fired: true, leadDays: 2, peakHolders: 5 },
      { thesisId: 2, group: "a", fired: true, leadDays: 6, peakHolders: 3 },
      { thesisId: 3, group: "a", fired: false, leadDays: null, peakHolders: 4 },
      { thesisId: 4, group: "a", fired: false, leadDays: null, peakHolders: 1 },
      { thesisId: 5, group: "b", fired: false, leadDays: null, peakHolders: 0 },
    ])
    expect(s).toEqual([
      { group: "a", reasons: 4, eligible: 3, fired: 2, rate: 66.7, medianLeadDays: 4 },
      { group: "b", reasons: 1, eligible: 0, fired: 0, rate: null, medianLeadDays: null },
    ])
  })
  it("median of odd, even and empty", () => {
    expect([median([3, 1, 2]), median([4, 1, 3, 2]), median([])]).toEqual([2, 2.5, null])
  })
})
