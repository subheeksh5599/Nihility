// The daily job's alert paths with Telegram, Centaur and the database replaced by fakes.
import { beforeEach, describe, expect, it, vi } from "vitest"

type Row = Record<string, unknown>
const sent: { chat: string; html: string }[] = []
const queries: { text: string; values: unknown[] }[] = []
let routes: [RegExp, (values: unknown[]) => Row[]][] = []
let failChat: string | null = null

vi.mock("@/lib/db", async (orig) => {
  const real = await orig<typeof import("@/lib/db")>()
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join("$").replace(/\s+/g, " ")
    queries.push({ text, values })
    const hit = routes.find(([re]) => re.test(text))
    return Promise.resolve(hit ? hit[1](values) : [])
  }
  return { ...real, db: () => sql }
})

vi.mock("@/lib/telegram", async (orig) => {
  const real = await orig<typeof import("@/lib/telegram")>()
  return {
    ...real,
    botToken: () => "t",
    sendMessage: vi.fn(async (chat: string, html: string) => {
      if (chat === failChat) throw new real.TelegramError(403, "Forbidden: bot was blocked by the user")
      sent.push({ chat, html })
    }),
  }
})

const mailed: { to: string; subject: string; text: string; unsubToken?: string | null }[] = []
vi.mock("@/lib/email", async (orig) => ({
  ...(await orig<typeof import("@/lib/email")>()),
  emailReady: () => true,
  sendEmail: vi.fn(async (m: { to: string; subject: string; text: string; unsubToken?: string | null }) => void mailed.push(m)),
}))

const thesis = (o: Partial<Row> = {}) => ({
  thesis: { id: 7251, assetId: 1, title: "Bitcoin <rebounds>", side: "long", horizon: "medium", status: "active", importance: 3, backerCount: 10, end: null, ...o },
  backers: {
    items: Array.from({ length: (o.holders as number) ?? 4 }, (_, i) => ({ traderId: i, holding: { positionId: i, direction: "long", openedAt: "2026-11-01" } })),
    total: 10,
    returned: 10,
  },
})
let detail = thesis()
const events: Row[] = []

vi.mock("@/lib/centaur/client", async (orig) => ({
  ...(await orig<typeof import("@/lib/centaur/client")>()),
  thesisDetail: vi.fn(async () => detail),
  traderEvents: vi.fn(async (ids: number[]) => events.filter((e) => ids.includes(e.traderId as number))),
  assetsByIds: vi.fn(async (ids: number[]) => ids.map((id) => ({ id, symbol: id === 1 ? "BTC" : `A${id}`, name: "x", logoUrl: null }))),
}))

const { dailyCheck, sendDigests, sendFollowedMoves, sendNoteReminders } = await import("@/lib/alerts")

beforeEach(() => {
  sent.length = 0
  mailed.length = 0
  queries.length = 0
  events.length = 0
  routes = []
  failChat = null
  detail = thesis()
  process.env.NIHILITY_SITE_URL = "https://nihility.test"
})

describe("early warning in the daily check", () => {
  const setup = (yesterday: number | null, adopters: Row[] = [{ profile_id: "p1", chat_id: "100" }]) => {
    routes = [
      [/SELECT thesis_id, max\(last_state\)/, () => [{ thesis_id: 7251, last_state: "live" }]],
      [/SELECT holders_on_side FROM snapshots/, () => (yesterday == null ? [] : [{ holders_on_side: yesterday }])],
      [/SELECT DISTINCT last_state FROM adoptions/, () => [{ last_state: "live" }]],
      [/coalesce\(st\.early_warnings, true\)/, () => adopters],
    ]
  }
  it("warns when holders on the side fall from 8 to 4, and stores today's count", async () => {
    setup(8)
    detail = thesis({ holders: 4 })
    const s = await dailyCheck()
    expect(s.warnings).toBe(1)
    expect(sent[0].chat).toBe("100")
    expect(sent[0].html).toContain("went from 8 to 4")
    expect(sent[0].html).toContain("Bitcoin &lt;rebounds&gt;")
    const snap = queries.find((q) => q.text.startsWith("INSERT INTO snapshots"))!
    expect(snap.values).toContain(4)
  })
  it("stays quiet on a small drop, on the first read and on an ended reason", async () => {
    setup(8)
    detail = thesis({ holders: 7 })
    expect((await dailyCheck()).warnings).toBe(0)
    setup(null)
    detail = thesis({ holders: 1 })
    expect((await dailyCheck()).warnings).toBe(0)
    setup(8)
    detail = thesis({ holders: 1, end: { at: "2026-12-12T00:00:00Z", reason: "invalidated" } })
    expect((await dailyCheck()).warnings).toBe(0)
    expect(sent.filter((m) => m.html.includes("Early warning"))).toHaveLength(0)
  })
  it("records a failed send instead of throwing, so the run carries on", async () => {
    setup(8, [
      { profile_id: "p1", chat_id: "100" },
      { profile_id: "p2", chat_id: "200" },
    ])
    failChat = "100"
    detail = thesis({ holders: 2 })
    const s = await dailyCheck()
    expect(s.warnings).toBe(1)
    expect(s.errors).toBe(0)
    const failed = queries.find((q) => q.text.includes("ok, error") && q.values.includes("p1"))
    expect(failed?.values.join(" ")).toContain("blocked")
  })
  it("uses a per-day event id so a second run the same day does not repeat", async () => {
    setup(8)
    detail = thesis({ holders: 2 })
    await dailyCheck()
    const q = queries.find((x) => /coalesce\(st\.early_warnings/.test(x.text))!
    expect(q.values[0]).toMatch(/^warn:7251:\d{4}-\d{2}-\d{2}$/)
    expect(q.text).toContain("n.event_id IS NULL")
  })
})

describe("moves by followed traders", () => {
  it("sends one message per chat listing opens and closes, skipping other event types", async () => {
    routes = [
      [/FROM follows f LEFT JOIN trader_cursor/, () => [{ trader_id: 5, trader_name: "Ann", seen_until: null }]],
      [/array_agg\(f\.trader_id\)/, () => [{ profile_id: "p1", chat_id: "100", ids: [5] }]],
    ]
    const now = new Date().toISOString()
    events.push(
      { traderId: 5, type: "open", direction: "long", assetId: 1, price: 90000, timeOfEvent: now },
      { traderId: 5, type: "close", direction: "short", assetId: 2, price: null, timeOfEvent: now },
      { traderId: 5, type: "comment", direction: null, assetId: 1, price: null, timeOfEvent: now }
    )
    const r = await sendFollowedMoves()
    expect(r).toEqual({ moves: 2, moveMessages: 1 })
    expect(sent[0].html).toContain("Ann opened a long on BTC at 90000")
    expect(sent[0].html).toContain("Ann closed a short on A2")
    expect(queries.some((q) => q.text.startsWith("INSERT INTO trader_cursor"))).toBe(true)
  })
  it("ignores events from before the stored cursor", async () => {
    routes = [
      [/FROM follows f LEFT JOIN trader_cursor/, () => [{ trader_id: 5, trader_name: "Ann", seen_until: "2026-12-12T10:00:00Z" }]],
      [/array_agg/, () => [{ profile_id: "p1", chat_id: "100", ids: [5] }]],
    ]
    events.push({ traderId: 5, type: "open", direction: "long", assetId: 1, price: 1, timeOfEvent: "2026-12-12T09:00:00Z" })
    expect(await sendFollowedMoves()).toEqual({ moves: 0, moveMessages: 0 })
    expect(sent).toHaveLength(0)
  })
  it("does nothing without follows", async () => {
    expect(await sendFollowedMoves()).toEqual({ moves: 0, moveMessages: 0 })
  })
})

describe("own-reason reminders", () => {
  it("sends the holder's own words back on the review date and marks it reminded", async () => {
    routes = [[/FROM notes n/, () => [{ profile_id: "p1", asset_id: 822, body: "AI <capex>", name: "NVIDIA", chat_id: "100" }]]]
    expect(await sendNoteReminders()).toEqual({ reminders: 1 })
    expect(sent[0].html).toContain("Look again: NVIDIA")
    expect(sent[0].html).toContain("AI &lt;capex&gt;")
    expect(sent[0].html).toContain("https://nihility.test/dashboard/asset/822")
    expect(queries.some((q) => q.text.startsWith("UPDATE notes SET reminded_on"))).toBe(true)
  })
  it("leaves a note unmarked when the send fails, so it retries tomorrow", async () => {
    routes = [[/FROM notes n/, () => [{ profile_id: "p1", asset_id: 822, body: "x", name: "NVIDIA", chat_id: "100" }]]]
    failChat = "100"
    expect(await sendNoteReminders()).toEqual({ reminders: 0 })
    expect(queries.some((q) => q.text.startsWith("UPDATE notes"))).toBe(false)
  })
})

describe("digest", () => {
  it("passes whether today is Monday into the query that picks daily and weekly holders", async () => {
    await sendDigests()
    const q = queries.find((x) => x.text.includes("coalesce(st.digest, 'daily')"))!
    expect(q.values).toEqual([new Date().getUTCDay() === 1])
  })
  it("lists each reason with its state and change in backers", async () => {
    routes = [
      [/coalesce\(st\.digest/, () => [{ profile_id: "p1", chat_id: "100" }]],
      [/FROM adoptions a WHERE a\.profile_id/, () => [
        { thesis_id: 1, title: "A", last_state: "live", today: 12, before: 10 },
        { thesis_id: 2, title: "B", last_state: "ended", last_reason: "invalidated", last_end_at: "2026-12-10T00:00:00Z" },
      ]],
    ]
    expect(await sendDigests()).toEqual({ digests: 1, digestFailed: 0 })
    expect(sent[0].html).toContain("live, 12 backers (+2 since yesterday)")
    expect(sent[0].html).toMatch(/B<\/a>: Proven wrong/)
  })
})

describe("email as a channel", () => {
  it("an email-only holder gets the digest by email with their unsubscribe token", async () => {
    routes = [
      [/coalesce\(st\.digest/, () => [{ profile_id: "p9", chat_id: null, email: "a@b.co", unsub_token: "tok9" }]],
      [/FROM adoptions a WHERE a\.profile_id/, () => [{ thesis_id: 1, title: "A <b>", last_state: "live", today: 5, before: 5 }]],
    ]
    expect(await sendDigests()).toEqual({ digests: 1, digestFailed: 0 })
    expect(sent).toHaveLength(0)
    expect(mailed[0]).toMatchObject({ to: "a@b.co", unsubToken: "tok9" })
    expect(mailed[0].subject).toMatch(/^Your reasons (today|this week)$/)
    expect(mailed[0].text).toMatch(/A <b> \(https:\/\/\S+\/dashboard\/reason\/1\): live, 5 backers/)
  })
  it("a holder with both channels gets an early warning on both, recorded once", async () => {
    routes = [
      [/SELECT thesis_id, max\(last_state\)/, () => [{ thesis_id: 7251, last_state: "live" }]],
      [/SELECT holders_on_side FROM snapshots/, () => [{ holders_on_side: 8 }]],
      [/SELECT DISTINCT last_state FROM adoptions/, () => [{ last_state: "live" }]],
      [/coalesce\(st\.early_warnings, true\)/, () => [{ profile_id: "p1", chat_id: "100", email: "a@b.co", unsub_token: "t" }]],
    ]
    detail = thesis({ holders: 2 })
    expect((await dailyCheck()).warnings).toBe(1)
    expect(sent).toHaveLength(1)
    expect(mailed[0].subject).toBe("Early warning: Bitcoin <rebounds>")
    expect(queries.filter((q) => q.text.startsWith("INSERT INTO notifications"))).toHaveLength(1)
  })
  it("the end-of-reason subject names the outcome", async () => {
    const { subjectFor } = await import("@/lib/alerts")
    const base = { id: "e", source: "webhook" as const, thesisId: 1, assetId: 1, title: "T", side: "long", horizon: null, endAt: null, backerCount: null }
    expect(subjectFor({ ...base, kind: "ended", endReason: "invalidated" })).toBe("Proven wrong: T")
    expect(subjectFor({ ...base, kind: "reopened", endReason: null })).toBe("Reads live again: T")
  })
})

describe("empty-profile janitor", () => {
  it("deletes only profiles older than the window with nothing stored under them", async () => {
    const { pruneEmptyProfiles } = await import("@/lib/store")
    routes = [[/DELETE FROM profiles p/, () => [{ id: "a" }, { id: "b" }]]]
    expect(await pruneEmptyProfiles(30)).toBe(2)
    const q = queries.find((x) => x.text.startsWith("DELETE FROM profiles p"))!
    expect(q.values).toEqual([30])
    for (const t of ["holdings", "adoptions", "notes", "follows", "settings", "telegram_chats", "email_subs"]) expect(q.text).toContain(`FROM ${t} x`)
  })
})
