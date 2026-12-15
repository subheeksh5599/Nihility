// The Holdings page's sample alert: the newest real end, written by the same function the bot uses.
import { beforeEach, describe, expect, it, vi } from "vitest"

const rows: Record<string, unknown>[] = []
vi.mock("@/lib/store", () => ({ recordRows: vi.fn(async () => rows) }))

const ended = (over: Record<string, unknown> = {}) => ({
  id: "e1", source: "webhook", kind: "ended", thesisId: 7251, assetId: 822, title: "AI spending keeps demand <strong> & rising", side: "long",
  endReason: "invalidated", endAt: "2026-12-15T06:25:43Z", backerCount: 40, adoptedBy: 0, receivedAt: "2026-12-15T06:26:00Z", ...over,
})

beforeEach(() => {
  rows.length = 0
  process.env.DATABASE_URL = "postgres://fake"
  process.env.NIHILITY_SITE_URL = "https://nihility-app.vercel.app"
})

const get = async () => {
  const { GET } = await import("@/app/api/alert-preview/route")
  return (await GET()).json()
}

describe("GET /api/alert-preview", () => {
  it("is the bot's own message for the newest real end, escaped", async () => {
    rows.push({ ...ended(), kind: "reopened", id: "r1" }, ended())
    const { messageFor } = await import("@/lib/alerts")
    const { preview } = await get()
    expect(preview.thesisId).toBe(7251)
    expect(preview.message).toBe(messageFor({ id: "e1", source: "webhook", kind: "ended", thesisId: 7251, assetId: 822, title: "AI spending keeps demand <strong> & rising", side: "long", horizon: null, endReason: "invalidated", endAt: "2026-12-15T06:25:43Z", backerCount: 40 }, null))
    expect(preview.message).toContain("&lt;strong&gt; &amp; rising")
    expect(preview.message).toContain(`<a href="https://nihility-app.vercel.app/dashboard/reason/7251">`)
  })

  it("skips test pings and ends with no reason attached", async () => {
    rows.push(ended({ id: "t", kind: "test", thesisId: null, title: null }), ended({ id: "n", thesisId: null }))
    expect((await get()).preview).toBeNull()
  })

  it("is empty, not an error, without a database", async () => {
    delete process.env.DATABASE_URL
    rows.push(ended())
    expect((await get()).preview).toBeNull()
  })
})
