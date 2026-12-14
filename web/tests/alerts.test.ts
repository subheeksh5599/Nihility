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

const { dailyCheck, sendRoundups, sendFollowedMoves, sendNoteReminders } = await import("@/lib/alerts")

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

// a fake `pending` table: queue() inserts, and a key queues once
const pendingKeys = new Map<string, { profile: string; kind: string; line: string }>()
const pendingRoute: [RegExp, (v: unknown[]) => Row[]] = [
  /INSERT INTO pending/,
  (v) => {
    const k = `${v[0]}|${v[1]}`
    if (pendingKeys.has(k)) return []
    pendingKeys.set(k, { profile: String(v[0]), kind: String(v[2]), line: String(v[3]) })
    return [{ key: v[1] }]
  },
]
beforeEach(() => pendingKeys.clear())

describe("early warning in the daily check", () => {
  const setup = (yesterday: number | null, adopters: Row[] = [{ profile_id: "p1" }]) => {
    routes = [
      [/SELECT thesis_id, max\(last_state\)/, () => [{ thesis_id: 7251, last_state: "live" }]],
      [/SELECT holders_on_side FROM snapshots/, () => (yesterday == null ? [] : [{ holders_on_side: yesterday }])],
      [/SELECT DISTINCT last_state FROM adoptions/, () => [{ last_state: "live" }]],
      [/coalesce\(st\.early_warnings, true\)/, () => adopters],
      pendingRoute,
    ]
  }
  it("warns when holders on the side fall from 8 to 4, and stores today's count", async () => {
    setup(8)
    detail = thesis({ holders: 4 })
    const s = await dailyCheck()
    expect(s.warnings).toBe(1)
    const w = [...pendingKeys.values()][0]
    expect(w).toMatchObject({ profile: "p1", kind: "warning" })
    expect(w.line).toContain("went from 8 to 4")
    expect(w.line).toContain("Bitcoin &lt;rebounds&gt;")
    const snap = queries.find((q) => q.text.startsWith("INSERT INTO snapshots"))!
    expect(snap.values).toContain(4)
  })
  it("sends nothing at once: a warning waits for the holder's own hour", async () => {
    setup(8)
    detail = thesis({ holders: 2 })
    await dailyCheck()
    expect(sent).toHaveLength(0)
    expect(mailed).toHaveLength(0)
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
    expect(pendingKeys.size).toBe(0)
  })
  it("queues a warning once per reason per day, however often the job runs", async () => {
    setup(8)
    detail = thesis({ holders: 2 })
    expect((await dailyCheck()).warnings).toBe(1)
    expect((await dailyCheck()).warnings).toBe(0)
    expect([...pendingKeys.keys()]).toEqual([expect.stringMatching(/^p1\|warn:7251:\d{4}-\d{2}-\d{2}$/)])
  })
})

describe("moves by followed traders", () => {
  it("queues opens and closes for each follower, skipping other event types", async () => {
    routes = [
      [/FROM follows f LEFT JOIN trader_cursor/, () => [{ trader_id: 5, trader_name: "Ann", seen_until: null }]],
      [/array_agg\(f\.trader_id\)/, () => [{ profile_id: "p1", ids: [5] }]],
      pendingRoute,
    ]
    const now = new Date().toISOString()
    events.push(
      { id: 11, traderId: 5, type: "open", direction: "long", assetId: 1, price: 90000, timeOfEvent: now },
      { id: 12, traderId: 5, type: "close", direction: "short", assetId: 2, price: null, timeOfEvent: now },
      { id: 13, traderId: 5, type: "comment", direction: null, assetId: 1, price: null, timeOfEvent: now }
    )
    expect(await sendFollowedMoves()).toEqual({ moves: 2, moveMessages: 2 })
    const lines = [...pendingKeys.values()].map((x) => x.line)
    expect(lines[0]).toContain("Ann opened a long on BTC at 90000")
    expect(lines[1]).toContain("Ann closed a short on A2")
    expect(sent).toHaveLength(0)
    expect(queries.some((q) => q.text.startsWith("INSERT INTO trader_cursor"))).toBe(true)
  })
  it("ignores events from before the stored cursor", async () => {
    routes = [
      [/FROM follows f LEFT JOIN trader_cursor/, () => [{ trader_id: 5, trader_name: "Ann", seen_until: "2026-12-12T10:00:00Z" }]],
      [/array_agg/, () => [{ profile_id: "p1", ids: [5] }]],
      pendingRoute,
    ]
    events.push({ id: 1, traderId: 5, type: "open", direction: "long", assetId: 1, price: 1, timeOfEvent: "2026-12-12T09:00:00Z" })
    expect(await sendFollowedMoves()).toEqual({ moves: 0, moveMessages: 0 })
  })
  it("does nothing without follows", async () => {
    expect(await sendFollowedMoves()).toEqual({ moves: 0, moveMessages: 0 })
  })
})

describe("own-reason reminders", () => {
  it("queues the holder's own words for their round-up on the review date and marks it", async () => {
    routes = [[/FROM notes n/, () => [{ profile_id: "p1", asset_id: 822, body: "AI <capex>", name: "NVIDIA", review_on: "2026-12-13" }]], pendingRoute]
    expect(await sendNoteReminders()).toEqual({ reminders: 1 })
    const r = [...pendingKeys.values()][0]
    expect(r.kind).toBe("reminder")
    expect(r.line).toContain("AI &lt;capex&gt;")
    expect(r.line).toContain("https://nihility.test/dashboard/asset/822")
    expect(queries.some((q) => q.text.startsWith("UPDATE notes SET reminded_on"))).toBe(true)
  })
})

describe("round-ups at the holder's hour", () => {
  const holder = (o: Row = {}) => ({ profile_id: "p1", chat_id: "100", digest: "changes", hour: 9, tz: "Asia/Kolkata", local_day: "2026-12-14", local_dow: 1, ...o })
  const reason = (o: Row = {}) => ({ thesis_id: 1, title: "A <b>", side: "long", last_state: "live", seen_state: "live", seen_backers: 42, seen_holding: 19, backers: 42, holding: 19, ...o })
  const setup = (h: Row, reasons: Row[], pend: Row[] = []) => {
    routes = [
      [/extract\(hour FROM now\(\) AT TIME ZONE/, () => [h]],
      [/FROM adoptions a WHERE a\.profile_id/, () => reasons],
      [/SELECT key, kind, line FROM pending/, () => pend],
    ]
  }

  it("picks holders whose own hour has come and who have not had one today", async () => {
    setup(holder(), [])
    await sendRoundups()
    const q = queries.find((x) => /extract\(hour FROM now\(\) AT TIME ZONE/.test(x.text))!
    expect(q.text).toContain(">= coalesce(st.digest_hour, 9)")
    expect(q.text).toContain("st.last_roundup_on < (now() AT TIME ZONE coalesce(st.tz, 'UTC'))::date")
  })
  it("sends nothing on a day with nothing new, and does not try again later that day", async () => {
    setup(holder(), [reason({ backers: 43, holding: 18 })])
    expect(await sendRoundups()).toEqual({ roundups: 0, quiet: 1, roundupFailed: 0 })
    expect(sent).toHaveLength(0)
    expect(queries.some((q) => q.text.startsWith("INSERT INTO settings (profile_id, last_roundup_on)"))).toBe(true)
  })
  it("tells what moved by at least two, with the numbers, and moves the baseline", async () => {
    setup(holder(), [reason({ holding: 16, backers: 45 })])
    expect(await sendRoundups()).toEqual({ roundups: 1, quiet: 0, roundupFailed: 0 })
    expect(sent[0].html).toContain("What moved on your reasons")
    expect(sent[0].html).toContain("traders still holding long 19 → 16, backers 42 → 45")
    expect(sent[0].html).toContain("A &lt;b&gt;")
    expect(sent[0].html).toContain("Sent at 9:00 am your time, only when something changed")
    const seen = queries.find((q) => q.text.startsWith("UPDATE adoptions SET seen_state"))!
    expect(seen.values.slice(0, 3)).toEqual(["live", 45, 16])
  })
  it("first look sets the baseline without a message", async () => {
    setup(holder(), [reason({ seen_state: null, seen_backers: null, seen_holding: null, holding: 3 })])
    expect((await sendRoundups()).quiet).toBe(1)
    expect(sent).toHaveLength(0)
    expect(queries.some((q) => q.text.startsWith("UPDATE adoptions SET seen_state"))).toBe(true)
  })
  it("folds queued warnings, moves and reminders into one message and marks them sent", async () => {
    setup(holder(), [reason()], [
      { key: "warn:1:d", kind: "warning", line: "• W" },
      { key: "move:9", kind: "move", line: "• M" },
      { key: "note:1:d", kind: "reminder", line: "• R" },
    ])
    expect((await sendRoundups()).roundups).toBe(1)
    expect(sent).toHaveLength(1)
    const html = sent[0].html
    expect(html.indexOf("Backers leaving")).toBeLessThan(html.indexOf("Moves by traders you follow"))
    expect(html).toContain("Look again")
    const mark = queries.find((q) => q.text.startsWith("UPDATE pending SET sent_at"))!
    expect(mark.values).toEqual(["p1", ["warn:1:d", "move:9", "note:1:d"]])
  })
  it("weekly holders get the full summary on Monday only", async () => {
    setup(holder({ digest: "weekly", local_dow: 1 }), [reason()])
    expect((await sendRoundups()).roundups).toBe(1)
    expect(sent[0].html).toContain("Your reasons this week")
    sent.length = 0
    setup(holder({ digest: "weekly", local_dow: 3 }), [reason({ holding: 2 })])
    expect((await sendRoundups()).quiet).toBe(1)
    expect(sent).toHaveLength(0)
  })
  it("with the round-up off, only queued extras are sent", async () => {
    setup(holder({ digest: "off" }), [reason({ holding: 2 })])
    expect((await sendRoundups()).quiet).toBe(1)
    setup(holder({ digest: "off" }), [reason({ holding: 2 })], [{ key: "move:1", kind: "move", line: "• M" }])
    expect((await sendRoundups()).roundups).toBe(1)
    expect(sent[0].html).not.toContain("What moved")
  })
  it("a failed send keeps everything queued for the next run", async () => {
    setup(holder(), [reason({ holding: 2 })])
    failChat = "100"
    expect(await sendRoundups()).toEqual({ roundups: 0, quiet: 0, roundupFailed: 1 })
    expect(queries.some((q) => q.text.startsWith("UPDATE pending SET sent_at"))).toBe(false)
    expect(queries.some((q) => q.text.startsWith("UPDATE adoptions SET seen_state"))).toBe(false)
  })
})

describe("email as a channel", () => {
  it("an email-only holder gets the round-up by email with their unsubscribe token", async () => {
    routes = [
      [/extract\(hour FROM now\(\) AT TIME ZONE/, () => [{ profile_id: "p9", chat_id: null, email: "a@b.co", unsub_token: "tok9", digest: "changes", hour: 8, local_day: "2026-12-14", local_dow: 1 }]],
      [/FROM adoptions a WHERE a\.profile_id/, () => [{ thesis_id: 1, title: "A <b>", side: "long", last_state: "live", seen_state: "live", seen_backers: 5, seen_holding: 5, backers: 9, holding: 5 }]],
    ]
    expect((await sendRoundups()).roundups).toBe(1)
    expect(sent).toHaveLength(0)
    expect(mailed[0]).toMatchObject({ to: "a@b.co", unsubToken: "tok9", subject: "Your reasons: what moved" })
    expect(mailed[0].text).toMatch(/A <b> \(https:\/\/\S+\/dashboard\/reason\/1\): backers 5 → 9/)
  })
  it("the end-of-reason subject names the outcome", async () => {
    const { subjectFor } = await import("@/lib/alerts")
    const base = { id: "e", source: "webhook" as const, thesisId: 1, assetId: 1, title: "T", side: "long", horizon: null, endAt: null, backerCount: null }
    expect(subjectFor({ ...base, kind: "ended", endReason: "invalidated" })).toBe("Proven wrong: T")
    expect(subjectFor({ ...base, kind: "reopened", endReason: null })).toBe("Reads live again: T")
  })
})

describe("empty-profile janitor", () => {
  it("deletes only profiles older than the window with nothing stored under them; a saved time zone alone does not count", async () => {
    const { pruneEmptyProfiles } = await import("@/lib/store")
    routes = [[/DELETE FROM profiles p/, () => [{ id: "a" }, { id: "b" }]]]
    expect(await pruneEmptyProfiles(30)).toBe(2)
    const q = queries.find((x) => x.text.startsWith("DELETE FROM profiles p"))!
    expect(q.values).toEqual([30])
    for (const t of ["holdings", "adoptions", "notes", "follows", "telegram_chats", "email_subs"]) expect(q.text).toContain(`FROM ${t} x`)
    expect(q.text).not.toContain("FROM settings x")
  })
})
