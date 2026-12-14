// The Telegram webhook: /why in any chat, inline lookups, and account commands kept private.
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { WhyInput } from "@/lib/rules"

const sent: { method: string; body: Record<string, unknown> }[] = []
const lookups: string[] = []
const sqlRun: string[] = []

const NVDA: WhyInput = {
  asset: { name: "NVIDIA", symbol: "NVDA" },
  via: null,
  thesis: { title: "Hyperscaler AI spending keeps demand strong", side: "long", horizon: "long_term", wrongIf: "Hyperscalers cut AI capex", backerCount: 42 },
  onSide: 19,
  seen: 40,
  liveCount: 6,
  reasonUrl: "https://n.test/dashboard/reason/7251",
  assetUrl: "https://n.test/dashboard/asset/822",
}

vi.mock("@/lib/telegram", async (orig) => {
  const real = await orig<typeof import("@/lib/telegram")>()
  const tg = vi.fn(async (method: string, body: Record<string, unknown>) => void sent.push({ method, body }))
  return { ...real, tg, sendMessage: (chat_id: number, text: string) => tg("sendMessage", { chat_id, text }), botUsername: async () => "Nihility567_bot" }
})
vi.mock("@/lib/lookup", () => ({
  whyFor: vi.fn(async (t: string) => {
    lookups.push(t)
    return t === "NVDA" ? NVDA : null
  }),
}))
vi.mock("@/lib/db", async (orig) => {
  const real = await orig<typeof import("@/lib/db")>()
  const sql = (strings: TemplateStringsArray) => {
    sqlRun.push(strings.join("?"))
    return Promise.resolve([])
  }
  return { ...real, db: () => sql }
})

const { POST } = await import("@/app/api/telegram/webhook/route")

const SECRET = "s".repeat(32)
const post = (update: unknown, secret: string | null = SECRET) =>
  POST(new Request("http://t/api/telegram/webhook", { method: "POST", headers: secret ? { "x-telegram-bot-api-secret-token": secret } : {}, body: JSON.stringify(update) }))
const message = (text: string, type = "private") => ({ message: { chat: { id: 5, type }, text } })

beforeEach(() => {
  sent.length = 0
  lookups.length = 0
  sqlRun.length = 0
  vi.stubEnv("TELEGRAM_WEBHOOK_SECRET", SECRET)
})

describe("telegram webhook", () => {
  it("refuses a call without the secret", async () => {
    expect((await post(message("/why NVDA"), null)).status).toBe(403)
    expect(sent).toEqual([])
  })

  it("answers /why with the top live reason", async () => {
    await post(message("/why nvda"))
    expect(lookups).toEqual(["NVDA"])
    expect(sent).toHaveLength(1)
    expect(sent[0].body.text).toContain("Hyperscaler AI spending keeps demand strong")
    expect(sent[0].body.text).toContain("<b>Proven wrong if:</b> Hyperscalers cut AI capex")
  })

  it("answers /why in a group, addressed to us or to nobody, and stays out of other bots' commands", async () => {
    await post(message("/why@Nihility567_bot NVDA", "supergroup"))
    await post(message("/why NVDA", "group"))
    await post(message("/why@OtherBot NVDA", "group"))
    expect(lookups).toEqual(["NVDA", "NVDA"])
    expect(sent).toHaveLength(2)
  })

  it("keeps account commands and chatter out of groups", async () => {
    await post(message("/status", "group"))
    await post(message("NVDA", "group"))
    expect(sent).toEqual([])
    expect(sqlRun).toEqual([])
  })

  it("reads a bare ticker in a private chat as /why", async () => {
    await post(message("$NVDA"))
    expect(lookups).toEqual(["NVDA"])
  })

  it("says so for an unknown ticker, and asks for one when it is missing", async () => {
    await post(message("/why ZZZZQ"))
    await post(message("/why"))
    expect(sent.map((s) => s.body.text)).toEqual(["Centaur does not list ZZZZQ. Try the ticker the asset trades under.", "Send a ticker after /why, for example /why NVDA or /why BTC."])
  })

  it("answers an inline query with one article carrying the same message", async () => {
    await post({ inline_query: { id: "q1", query: "nvda" } })
    expect(sent).toHaveLength(1)
    const { method, body } = sent[0]
    expect(method).toBe("answerInlineQuery")
    const results = body.results as { id: string; title: string; input_message_content: { message_text: string; parse_mode: string } }[]
    expect(results).toHaveLength(1)
    expect(results[0].title).toBe("NVIDIA: Hyperscaler AI spending keeps demand strong")
    expect(results[0].input_message_content.parse_mode).toBe("HTML")
    expect(results[0].input_message_content.message_text).toContain("19 of 40 backers shown still hold long")
  })

  it("answers an empty or unknown inline query with no results", async () => {
    await post({ inline_query: { id: "q2", query: "" } })
    await post({ inline_query: { id: "q3", query: "zzzzq" } })
    expect(sent.map((s) => (s.body.results as unknown[]).length)).toEqual([0, 0])
  })
})
