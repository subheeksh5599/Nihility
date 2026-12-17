import { describe, expect, it } from "vitest"

import { messageFor } from "@/lib/alerts"
import { whyMessage, whyQuery, type WhyInput, composeRoundup, hourLabel, reasonChange, validTz, type RoundupInput, formatDay, horizonLabel, parseTickers, priceSummary, TRACKS, trackedBy, viewScoreboard, weakening, rankReasons, tallyScoreboard, liveCountingBySide, shouldAlert, statusChange, stillHoldingSplit, tgEscape, voicesPerMonth } from "@/lib/rules"

const holding = (direction: "long" | "short") => ({ positionId: 1, direction, openedAt: "2026-11-01T00:00:00Z" })

describe("still-holding split (DESIGN §3)", () => {
  const backers = [
    { traderId: 1, holding: holding("long") },
    { traderId: 2, holding: holding("long") },
    { traderId: 3, holding: holding("short") },
    { traderId: 4, holding: null },
    { traderId: 5, holding: holding("long") },
  ]
  it("splits backers still on the side into other live reason and no live reason", () => {
    const s = stillHoldingSplit("long", backers, new Set([2, 3]))
    expect(s).toEqual({ backers: 5, still: 3, otherLiveReason: 1, noLiveReason: 2 })
  })
  it("always adds up: still = other + none", () => {
    const s = stillHoldingSplit("short", backers, new Set([3]))
    expect(s.still).toBe(s.otherLiveReason + s.noLiveReason)
    expect(s).toEqual({ backers: 5, still: 1, otherLiveReason: 1, noLiveReason: 0 })
  })
  it("a both-sides thesis has nobody still on its side", () => {
    expect(stillHoldingSplit("both", backers, new Set([1])).still).toBe(0)
  })
  it("live counting ignores non-counting backers and both-sides theses", () => {
    const c = liveCountingBySide([
      { side: "long", backers: [{ traderId: 1, counts: true }, { traderId: 2, counts: false }] },
      { side: "both", backers: [{ traderId: 3, counts: true }] },
      { side: "short", backers: [{ traderId: 4, counts: true }] },
    ])
    expect([...c.long]).toEqual([1])
    expect([...c.short]).toEqual([4])
  })
})

describe("timeline from post dates", () => {
  it("counts voices per month, fills empty months and keeps only this thesis", () => {
    const r = (m: string | null, attached: number | null = 7) => ({ id: 1, side: "long" as const, horizon: "swing", messageWrittenAt: m, attachedThesisId: attached, source: null })
    const out = voicesPerMonth(
      [
        { reasonsTotal: 4, reasons: [r("2026-09-03T00:00:00Z"), r("2026-11-20T00:00:00Z"), r("2026-11-21T00:00:00Z", 9)] },
        { reasonsTotal: 2, reasons: [r(null), r("2026-09-30T00:00:00Z")] },
      ],
      7
    )
    expect(out.months).toEqual([
      { month: "2026-09", voices: 2 },
      { month: "2026-10", voices: 0 },
      { month: "2026-11", voices: 1 },
    ])
    expect(out.returned).toBe(3)
    expect(out.total).toBe(6)
  })
})

describe("alert rules", () => {
  it("a short-term end does not alert a long-term holder; equal or longer does", () => {
    expect(shouldAlert("structural", "tactical")).toBe(false)
    expect(shouldAlert("swing", "swing")).toBe(true)
    expect(shouldAlert("tactical", "structural")).toBe(true)
    expect(shouldAlert(null, "tactical")).toBe(true)
  })
  it("status changes", () => {
    expect(statusChange("live", true)).toBe("ended")
    expect(statusChange("ended", false)).toBe("reopened")
    expect(statusChange("live", false)).toBeNull()
    expect(statusChange("ended", true)).toBeNull()
  })
  it("labels", () => {
    expect(horizonLabel("structural")).toBe("Long term")
    expect(horizonLabel(undefined)).toBe("Time frame not stated")
    expect(formatDay("2026-12-03T14:19:31.767Z")).toBe("3 Dec 2026")
  })
})

describe("telegram text is escaped", () => {
  it("escapes the characters Telegram HTML parses", () => {
    expect(tgEscape(`<b>"x" & y</b>`)).toBe(`&lt;b&gt;"x" &amp; y&lt;/b&gt;`)
  })
  it("an end message never carries raw HTML from the thesis title", () => {
    const m = messageFor(
      { id: "e1", source: "webhook", kind: "ended", thesisId: 5792, assetId: 1, title: '<a href="x">click</a> & win', side: "long", horizon: null, endReason: "invalidated", endAt: "2026-12-08T14:19:31Z", backerCount: 33 },
      "swing"
    )
    expect(m).toContain("&lt;a href=\"x\"&gt;click&lt;/a&gt; &amp; win")
    expect(m).toContain("Proven wrong")
    expect(m).toContain("Ended as of 8 Dec 2026")
    expect(m).toContain("/dashboard/reason/5792")
  })
  it("says one trader, not one traders", () => {
    const one = messageFor({ id: "e2", source: "webhook", kind: "ended", thesisId: 1, assetId: 1, title: "x", side: "long", horizon: null, endReason: "expired", endAt: "2026-12-08T14:19:31Z", backerCount: 1 }, null)
    expect(one).toContain("1 trader backed it.")
    expect(one).not.toContain("1 traders")
  })
})

describe("display order", () => {
  it("puts real claims by weight first and the chart-readings bucket last", () => {
    const out = rankReasons([
      { id: 1, kind: "technical", importance: 900 },
      { id: 2, kind: "standard", importance: 10 },
      { id: 3, kind: "standard", importance: 50 },
    ])
    expect(out.map((t) => t.id)).toEqual([3, 2, 1])
  })
})

describe("reason scoreboard", () => {
  const b = (id: number) => ({ traderId: id, traderName: `t${id}` })
  it("tallies ends per trader and gives a share only at the minimum sample", () => {
    const rows = tallyScoreboard(
      [
        { reason: "invalidated", backers: [b(1), b(2)] },
        { reason: "played_out", backers: [b(1)] },
        { reason: "expired", backers: [b(1)] },
        { reason: "target_hit", backers: [b(1)] },
        { reason: "invalidated", backers: [b(1)] },
        { reason: "unknown_future_value", backers: [b(2)] },
      ],
      5
    )
    expect(rows[0]).toMatchObject({ traderId: 1, ended: 5, invalidated: 2, played_out: 1, expired: 1, target_hit: 1, wrongShare: 0.4 })
    expect(rows[1]).toMatchObject({ traderId: 2, ended: 1, invalidated: 1, wrongShare: null })
  })
})

describe("ticker import", () => {
  it("reads a plain list with $ signs, duplicates and mixed separators", () => {
    expect(parseTickers("$btc, nvda; AAPL\naapl  tsla")).toEqual(["BTC", "NVDA", "AAPL", "TSLA"])
  })
  it("reads the symbol column of a broker CSV", () => {
    expect(parseTickers('Account,Symbol,Quantity\n"X1","NVDA",10\n"X1","VOO",3')).toEqual(["NVDA", "VOO"])
  })
  it("drops junk and caps the count", () => {
    expect(parseTickers("this-is-way-too-long-for-a-ticker ok", 5)).toEqual(["OK"])
    expect(parseTickers("A B C D E F", 3)).toEqual(["A", "B", "C"])
  })
})

describe("price summary and early warnings", () => {
  it("averages entry and open return per side and reads the mark", () => {
    const p = priceSummary([
      { direction: "long", openPrice: 100, currentPrice: 120, currentReturnPercentage: 20, quoteSymbol: "USD" },
      { direction: "long", openPrice: 80, currentPrice: 120, currentReturnPercentage: 50, quoteSymbol: "USD" },
      { direction: "short", openPrice: 130, currentPrice: 120, currentReturnPercentage: 7.7, quoteSymbol: "USD" },
      { direction: "long", openPrice: null, currentPrice: null, currentReturnPercentage: null, quoteSymbol: null },
    ])
    expect(p.current).toBe(120)
    expect(p.quote).toBe("USD")
    expect(p.long).toEqual({ positions: 3, avgEntry: 90, avgReturn: 35 })
    expect(p.short.positions).toBe(1)
  })
  it("warns only on a real drop in holders on the side", () => {
    expect(weakening(8, 6)).toBe(true)
    expect(weakening(8, 7)).toBe(false)
    expect(weakening(3, 2)).toBe(false)
    expect(weakening(null, 0)).toBe(false)
  })
})

describe("scoreboard view controls", () => {
  const row = (name: string, ended: number, invalidated: number, played_out = 0, target_hit = 0) => ({
    name, ended, invalidated, played_out, target_hit, expired: ended - invalidated - played_out - target_hit, wrongShare: ended >= 5 ? invalidated / ended : null,
  })
  const rows = [row("Ann", 10, 1, 6), row("Bo", 6, 5, 1), row("Cy", 3, 0, 3), row("Di", 8, 4, 2, 2)]
  it("sorts by ended reasons by default", () => {
    expect(viewScoreboard(rows, {}).map((r) => r.name)).toEqual(["Ann", "Di", "Bo", "Cy"])
  })
  it("ranks least and most often proven wrong, unscored traders last", () => {
    expect(viewScoreboard(rows, { sort: "least-wrong" }).map((r) => r.name)).toEqual(["Ann", "Di", "Bo", "Cy"])
    expect(viewScoreboard(rows, { sort: "most-wrong" }).map((r) => r.name)).toEqual(["Bo", "Di", "Ann", "Cy"])
  })
  it("ranks by played out plus target hit", () => {
    expect(viewScoreboard(rows, { sort: "played-out" }).map((r) => r.name)).toEqual(["Ann", "Di", "Cy", "Bo"])
  })
  it("filters by a floor on ended reasons and by name", () => {
    expect(viewScoreboard(rows, { minEnded: 5 }).map((r) => r.name)).toEqual(["Ann", "Di", "Bo"])
    expect(viewScoreboard(rows, { q: "zz" }).map((r) => r.name)).toEqual([])
    expect(viewScoreboard(rows, { q: "di" }).map((r) => r.name)).toEqual(["Di"])
  })
})

describe("fund tickers", () => {
  it("reads VOO, $spy and gbtc as the asset they track, and nothing for a plain stock", () => {
    expect(trackedBy("VOO")).toEqual({ assetId: 839, tracks: "S&P 500" })
    expect(trackedBy("$spy")?.assetId).toBe(839)
    expect(trackedBy(" gbtc ")?.tracks).toBe("bitcoin")
    expect(trackedBy("NVDA")).toBeNull()
  })
  it("maps each tracked asset to one name", () => {
    const names = new Map<number, Set<string>>()
    for (const t of Object.values(TRACKS)) names.set(t.assetId, (names.get(t.assetId) ?? new Set()).add(t.tracks))
    for (const [, n] of names) expect(n.size).toBe(1)
  })
})

describe("round-up rules", () => {
  const seen = { state: "live", backers: 42, holding: 19 }
  it("names what moved by at least two, and stays quiet on smaller wiggles", () => {
    expect(reasonChange(seen, { state: "live", backers: 43, holding: 18 }, "long")).toBeNull()
    expect(reasonChange(seen, { state: "live", backers: 42, holding: 17 }, "long")).toBe("traders still holding long 19 → 17")
    expect(reasonChange(seen, { state: "live", backers: 40, holding: 21 }, "short")).toBe("traders still holding short 19 → 21, backers 42 → 40")
  })
  it("never repeats an end or reopen, and the first look is only a baseline", () => {
    expect(reasonChange(seen, { state: "ended", backers: 10, holding: 1 }, "long")).toBeNull()
    expect(reasonChange({ ...seen, state: "ended" }, { state: "live", backers: 1, holding: 1 }, "long")).toBeNull()
    expect(reasonChange({ state: null, backers: null, holding: null }, { state: "live", backers: 1, holding: 1 }, "long")).toBeNull()
  })
  const base: RoundupInput = { mode: "changes", isWeeklyDay: false, hour: 9, settingsUrl: "https://x.test/a", changes: [], summary: [], warnings: [], moves: [], reminders: [] }
  it("has nothing to say when nothing is new", () => {
    expect(composeRoundup(base)).toBeNull()
    expect(composeRoundup({ ...base, mode: "weekly", summary: [{ title: "A", url: "u", state: "live" }] })).toBeNull()
    expect(composeRoundup({ ...base, mode: "off", changes: [{ title: "A", url: "u", change: "c" }] })).toBeNull()
  })
  it("orders warnings first and says when and how to change it", () => {
    const r = composeRoundup({ ...base, warnings: ["• w"], changes: [{ title: "A&B", url: "https://x.test/r", change: "backers 1 → 3" }], reminders: ["• r"] })!
    expect(r.sections).toEqual(["warnings", "changes", "reminders"])
    expect(r.subject).toBe("Backers are leaving a reason you hold")
    expect(r.html).toContain('<a href="https://x.test/r">A&amp;B</a>: backers 1 → 3')
    expect(r.html).toContain("Sent at 9:00 am your time, only when something changed. Ends always come at once.")
    expect(r.html).toContain('<a href="https://x.test/a">Change when</a>')
  })
  it("a weekly holder gets the summary on Monday", () => {
    const r = composeRoundup({ ...base, mode: "weekly", isWeeklyDay: true, summary: [{ title: "A", url: "u", state: "live, 4 backers" }] })!
    expect(r.sections).toEqual(["week"])
    expect(r.html).toContain("Mondays, plus anything urgent")
  })
  it("labels hours on a 12-hour clock and checks time zones", () => {
    expect([0, 9, 12, 13, 23].map(hourLabel)).toEqual(["12:00 am", "9:00 am", "12:00 pm", "1:00 pm", "11:00 pm"])
    expect(validTz("Asia/Kolkata")).toBe("Asia/Kolkata")
    expect(validTz("UTC")).toBe("UTC")
    expect(validTz("Mars/Olympus")).toBeNull()
    expect(validTz(5)).toBeNull()
  })
})

describe("the /why answer", () => {
  const base: WhyInput = {
    asset: { name: "S&P 500", symbol: "SP500" },
    via: "VOO",
    thesis: { title: "Earnings <beat> & rates fall", side: "long", horizon: "swing", wrongIf: "CPI prints hot", backerCount: 1 },
    onSide: 1,
    seen: 1,
    liveCount: 1,
    reasonUrl: "https://n.test/r/1",
    assetUrl: "https://n.test/a/839",
  }
  it("names the fund it read, escapes reason text, and uses singulars", () => {
    const m = whyMessage(base)
    expect(m.split("\n")[0]).toBe("<b>S&amp;P 500</b> (SP500), read from VOO")
    expect(m).toContain('<a href="https://n.test/r/1">Earnings &lt;beat&gt; &amp; rates fall</a>')
    expect(m).toContain("1 backer · 1 of 1 backers still hold long · 1 live reason on it")
    expect(m).not.toContain("shown")
  })
  it("says plainly when there is no live reason", () => {
    expect(whyMessage({ ...base, via: null, thesis: null, onSide: null, seen: 0, liveCount: 0, reasonUrl: null })).toBe(
      '<b>S&amp;P 500</b> (SP500)\n\nNo live reason from traders with money in today.\n\n<a href="https://n.test/a/839">Open it on Nihility</a>'
    )
  })
  it("reads one ticker from /why, a mention, or a $ sign, and nothing else", () => {
    expect(["/why nvda", "/why@Nihility567_bot BTC", "$eth", "  brk.b ", "/WHY spx"].map(whyQuery)).toEqual(["NVDA", "BTC", "ETH", "BRK.B", "SPX"])
    expect(["/why", "/why two words", "", "<script>", "ABCDEFGHIJKLM"].map(whyQuery)).toEqual([null, null, null, null, null])
  })
})
