// Email: the Brevo request, the Telegram-to-email conversion, delivery across channels, and the email routes.
import { beforeEach, describe, expect, it, vi } from "vitest"

const KEY = "K".repeat(43)
const calls: { url: string; init: RequestInit }[] = []
let brevo: { status: number; body: unknown } = { status: 201, body: { messageId: "<m1@brevo>" } }
const tgSent: string[] = []
let tgFail = false

vi.stubGlobal(
  "fetch",
  vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    // like the real API: an empty headers object is refused, as production showed
    const sent = JSON.parse(String(init.body ?? "{}")) as { headers?: object }
    if (String(url).includes("brevo") && sent.headers && !Object.keys(sent.headers).length) {
      return new Response(JSON.stringify({ code: "invalid_parameter", message: "headers is blank" }), { status: 400, headers: { "content-type": "application/json" } })
    }
    return new Response(JSON.stringify(brevo.body), { status: brevo.status, headers: { "content-type": "application/json" } })
  })
)

vi.mock("@/lib/telegram", async (orig) => {
  const real = await orig<typeof import("@/lib/telegram")>()
  return {
    ...real,
    siteUrl: () => "https://nihility.test",
    botToken: () => (process.env.TELEGRAM_BOT_TOKEN ? "t" : null),
    sendMessage: vi.fn(async (_c: string, html: string) => {
      if (tgFail) throw new real.TelegramError(403, "blocked")
      tgSent.push(html)
    }),
  }
})

// in-memory email_subs for the route tests
type Sub = { email: string; confirmHash: string | null; sentAgo: number | null; confirmed: boolean; unsub: string }
const subs = new Map<string, Sub>()
vi.mock("@/lib/store", async () => {
  const { profileIdFor } = await import("@/lib/db")
  return {
    ensureProfile: vi.fn(async () => "p1"),
    profileView: vi.fn(async (id: string) => {
      const s = subs.get(id)
      return { email: s ? { address: s.email, confirmed: s.confirmed, confirmedAt: null, sentAt: null } : null }
    }),
    lastConfirmSent: vi.fn(async (id: string) => subs.get(id)?.sentAgo ?? null),
    setEmail: vi.fn(async (id: string, email: string, confirm: string, unsub: string) => {
      const prior = subs.get(id)
      if (prior && prior.email.toLowerCase() === email.toLowerCase() && prior.confirmed) return { already: true }
      subs.set(id, { email, confirmHash: profileIdFor(confirm), sentAgo: 0, confirmed: false, unsub })
      return { already: false }
    }),
    confirmEmail: vi.fn(async (t: string) => {
      for (const s of subs.values())
        if (s.confirmHash === profileIdFor(t)) {
          s.confirmed = true
          s.confirmHash = null
          return true
        }
      return false
    }),
    unsubscribe: vi.fn(async (u: string) => {
      for (const [k, s] of subs) if (s.unsub === u) return subs.delete(k)
      return false
    }),
    removeEmail: vi.fn(async (id: string) => void subs.delete(id)),
    emailFor: vi.fn(async (id: string) => {
      const s = subs.get(id)
      return s ? { email: s.email, confirmed_at: s.confirmed ? "2026-12-13" : null, unsub_token: s.unsub } : null
    }),
  }
})
vi.mock("@/lib/db", async (orig) => {
  const real = await orig<typeof import("@/lib/db")>()
  const sql = (strings: TemplateStringsArray) => Promise.resolve(strings.join("?").includes("count(*)") ? [{ n: 0 }] : [])
  return { ...real, db: () => sql }
})

const email = await import("@/lib/email")
const { deliver } = await import("@/lib/deliver")
const { PUT: emailPut, DELETE: emailDelete } = await import("@/app/api/me/email/route")
const { POST: emailTestPost } = await import("@/app/api/me/email/test/route")
const { GET: confirmGet } = await import("@/app/api/email/confirm/route")
const { POST: unsubPost } = await import("@/app/api/email/unsubscribe/route")

const req = (url: string, init: RequestInit = {}) => new Request(`https://nihility.test${url}`, { ...init, headers: { "x-nihility-key": KEY, ...(init.headers as object) } })
const brevoBody = (i = calls.length - 1) => JSON.parse(String(calls[i].init.body))

beforeEach(() => {
  calls.length = 0
  tgSent.length = 0
  tgFail = false
  subs.clear()
  brevo = { status: 201, body: { messageId: "<m1@brevo>" } }
  process.env.BREVO_API_KEY = "xkeysib-test"
  process.env.EMAIL_FROM = "subheeksh@proton.me"
  delete process.env.TELEGRAM_BOT_TOKEN
})

describe("email helpers", () => {
  it.each(["a@b.co", "first.last+tag@sub.example.org", "subheeksh@proton.me"])("accepts %s", (v) => expect(email.isEmail(v)).toBe(true))
  it.each(["", "a@b", "a b@c.com", "<a@b.com>", "a@b.c", 42, `${"a".repeat(250)}@b.com`])("refuses %j", (v) => expect(email.isEmail(v)).toBe(false))

  it("turns Telegram HTML into an email body and plain text", () => {
    const r = email.fromTelegramHtml('<b>Proven wrong</b>\n\nBitcoin &lt;rebounds&gt; &amp; more\n<a href="https://x.test/r/1">See why</a>')
    expect(r.html).toBe('<b>Proven wrong</b><br>\n<br>\nBitcoin &lt;rebounds&gt; &amp; more<br>\n<a href="https://x.test/r/1">See why</a>')
    expect(r.text).toBe("Proven wrong\n\nBitcoin <rebounds> & more\nSee why (https://x.test/r/1)")
  })

  it("wraps with settings and an unsubscribe link only when there is a token", () => {
    expect(email.wrap("hi", "tok_123")).toContain("https://nihility.test/email/unsubscribe?u=tok_123")
    expect(email.wrap("hi", null)).not.toContain("unsubscribe")
    expect(email.wrap("hi", null)).toContain("https://nihility.test/dashboard/alerts")
  })
})

describe("sendEmail (Brevo)", () => {
  it("posts the documented payload with the key, reply-to and one-click unsubscribe headers", async () => {
    await email.sendEmail({ to: "a@b.co", subject: "S", html: "<b>x</b>", text: "x", unsubToken: "tok_abc" })
    expect(calls[0].url).toBe("https://api.brevo.com/v3/smtp/email")
    expect((calls[0].init.headers as Record<string, string>)["api-key"]).toBe("xkeysib-test")
    const b = brevoBody()
    expect(b.sender).toEqual({ name: "Nihility", email: "subheeksh@proton.me" })
    expect(b.replyTo).toEqual({ email: "subheeksh@proton.me" })
    expect(b.to).toEqual([{ email: "a@b.co" }])
    expect(b.subject).toBe("S")
    expect(b.htmlContent).toContain("<b>x</b>")
    expect(b.textContent).toContain("Stop these emails: https://nihility.test/email/unsubscribe?u=tok_abc")
    expect(b.headers).toEqual({
      "List-Unsubscribe": "<https://nihility.test/api/email/unsubscribe?u=tok_abc>",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    })
  })
  it("leaves the headers field out of the confirmation email, since Brevo refuses an empty one", async () => {
    await email.sendEmail({ to: "a@b.co", subject: "S", html: "x", text: "x" })
    expect("headers" in brevoBody()).toBe(false)
  })
  it("raises Brevo's message on a refusal", async () => {
    brevo = { status: 401, body: { code: "unauthorized", message: "Key not found" } }
    await expect(email.sendEmail({ to: "a@b.co", subject: "S", html: "x", text: "x" })).rejects.toMatchObject({ status: 401, message: "Key not found" })
  })
  it("refuses to send without a key or a sender", async () => {
    delete process.env.BREVO_API_KEY
    expect(email.emailReady()).toBe(false)
    await expect(email.sendEmail({ to: "a@b.co", subject: "S", html: "x", text: "x" })).rejects.toMatchObject({ status: 503 })
    expect(calls).toHaveLength(0)
  })
})

describe("deliver across channels", () => {
  it("sends on both channels and succeeds", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "t"
    const d = await deliver({ chat_id: "100", email: "a@b.co", unsub_token: "u1" }, { subject: "S", html: "<b>Hi</b>" })
    expect(d).toEqual({ ok: true, errors: [] })
    expect(tgSent).toEqual(["<b>Hi</b>"])
    expect(brevoBody().subject).toBe("S")
  })
  it("counts as delivered when email works and Telegram fails, and reports the failure", async () => {
    process.env.TELEGRAM_BOT_TOKEN = "t"
    tgFail = true
    const d = await deliver({ chat_id: "100", email: "a@b.co" }, { subject: "S", html: "x" })
    expect(d.ok).toBe(true)
    expect(d.errors).toEqual(["telegram: blocked"])
  })
  it("email-only profile with no bot token still gets it", async () => {
    const d = await deliver({ email: "a@b.co" }, { subject: "S", html: "x" })
    expect(d).toEqual({ ok: true, errors: [] })
  })
  it("fails with reasons when nothing can send", async () => {
    delete process.env.BREVO_API_KEY
    expect(await deliver({ email: "a@b.co" }, { subject: "S", html: "x" })).toEqual({ ok: false, errors: ["email: not set up"] })
    expect(await deliver({}, { subject: "S", html: "x" })).toEqual({ ok: false, errors: ["no channel"] })
  })
})

describe("email routes", () => {
  const put = (b: unknown) => emailPut(req("/api/me/email", { method: "PUT", body: JSON.stringify(b) }))

  it("sets an address and mails a confirmation link, then the link confirms it", async () => {
    const r = await put({ email: " subheeksh@proton.me " })
    expect(r.status).toBe(200)
    expect((await r.json()).email).toMatchObject({ address: "subheeksh@proton.me", confirmed: false })
    const b = brevoBody()
    expect(b.to).toEqual([{ email: "subheeksh@proton.me" }])
    const link = /https:\/\/nihility\.test\/api\/email\/confirm\?t=([A-Za-z0-9_-]{43})/.exec(b.textContent)!
    expect(link).not.toBeNull()
    const c = await confirmGet(new Request(link[0]))
    expect(c.status).toBe(303)
    expect(c.headers.get("location")).toBe("https://nihility.test/dashboard/alerts?email=confirmed")
    expect(subs.get("p1")!.confirmed).toBe(true)
    // the same link a second time is spent
    expect((await confirmGet(new Request(link[0]))).headers.get("location")).toContain("email=invalid")
  })
  it("does not mail again for an address already confirmed", async () => {
    subs.set("p1", { email: "a@b.co", confirmHash: null, sentAgo: 999, confirmed: true, unsub: "u".repeat(43) })
    expect((await put({ email: "A@B.co" })).status).toBe(200)
    expect(calls).toHaveLength(0)
  })
  it("asks to wait a minute between links", async () => {
    subs.set("p1", { email: "a@b.co", confirmHash: "h", sentAgo: 20, confirmed: false, unsub: "u".repeat(43) })
    const r = await put({ email: "a@b.co" })
    expect(r.status).toBe(429)
    expect((await r.json()).error).toMatch(/Wait 40 s/)
  })
  it.each([[{ email: "nope" }], [{ email: 5 }], [{}]])("refuses %j", async (b) => {
    expect((await put(b)).status).toBe(422)
  })
  it("answers 503 when email is not set up, and 502 when Brevo refuses", async () => {
    delete process.env.BREVO_API_KEY
    expect((await put({ email: "a@b.co" })).status).toBe(503)
    process.env.BREVO_API_KEY = "k"
    brevo = { status: 400, body: { message: "sender not verified" } }
    const r = await put({ email: "a@b.co" })
    expect(r.status).toBe(502)
    expect((await r.json()).error).toContain("sender not verified")
  })
  it("rejects a malformed confirm token without touching the store", async () => {
    expect((await confirmGet(new Request("https://nihility.test/api/email/confirm?t=short"))).headers.get("location")).toContain("email=invalid")
  })
  it("test email needs a confirmed address", async () => {
    subs.set("p1", { email: "a@b.co", confirmHash: "h", sentAgo: 999, confirmed: false, unsub: "u".repeat(43) })
    expect((await emailTestPost(req("/x", { method: "POST" }))).status).toBe(409)
    subs.get("p1")!.confirmed = true
    expect((await emailTestPost(req("/x", { method: "POST" }))).status).toBe(200)
    expect(brevoBody().headers["List-Unsubscribe"]).toContain("u".repeat(43))
  })
  it("one-click unsubscribe from a mail app answers JSON; the footer form redirects", async () => {
    const tok = "u".repeat(43)
    subs.set("p1", { email: "a@b.co", confirmHash: null, sentAgo: 9, confirmed: true, unsub: tok })
    const oneClick = await unsubPost(new Request(`https://nihility.test/api/email/unsubscribe?u=${tok}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "List-Unsubscribe=One-Click" }))
    expect([oneClick.status, await oneClick.json()]).toEqual([200, { ok: true }])
    expect(subs.size).toBe(0)
    subs.set("p1", { email: "a@b.co", confirmHash: null, sentAgo: 9, confirmed: true, unsub: tok })
    const form = await unsubPost(new Request(`https://nihility.test/api/email/unsubscribe?u=${tok}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "" }))
    expect(form.status).toBe(303)
    expect(form.headers.get("location")).toBe("https://nihility.test/email/unsubscribe?done=1")
    const again = await unsubPost(new Request(`https://nihility.test/api/email/unsubscribe?u=${tok}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "" }))
    expect(again.headers.get("location")).toContain("done=0")
  })
  it("removing the address stops email", async () => {
    subs.set("p1", { email: "a@b.co", confirmHash: null, sentAgo: 9, confirmed: true, unsub: "u".repeat(43) })
    const r = await emailDelete(req("/x", { method: "DELETE" }))
    expect((await r.json()).email).toBeNull()
  })
})
