// The bot's /why lookup against the live Centaur API: real tickers, a fund, and an unknown one.
import { describe, expect, it } from "vitest"

import { whyFor } from "@/lib/lookup"
import { whyMessage } from "@/lib/rules"

describe.skipIf(!process.env.CENTAUR_API_KEY)("/why lookup, live", { timeout: 60_000 }, () => {
  it("NVDA resolves to NVIDIA with a live reason and a backer count that adds up", async () => {
    const w = await whyFor("NVDA")
    expect(w?.asset.name).toBe("NVIDIA")
    expect(w?.via).toBeNull()
    expect(w?.thesis?.wrongIf.length).toBeGreaterThan(0)
    expect(w!.onSide!).toBeGreaterThanOrEqual(0)
    expect(w!.onSide!).toBeLessThanOrEqual(w!.seen)
    expect(w!.liveCount).toBeGreaterThan(0)
    expect(whyMessage(w!)).toContain("<b>Proven wrong if:</b>")
  })

  it("a fund ticker reads as the asset it tracks and says so", async () => {
    const w = await whyFor("VOO")
    expect(w?.asset.symbol).toBe("SP500")
    expect(w?.via).toBe("VOO")
    expect(whyMessage(w!).split("\n")[0]).toContain("read from VOO")
  })

  it("an unknown ticker is null, not an error", async () => {
    expect(await whyFor("ZZZZQ")).toBeNull()
  })
})
