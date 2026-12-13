// The browser's API helper: errors come back as messages, and a cut-off body is never read as data.
import { afterEach, describe, expect, it, vi } from "vitest"

import { api } from "@/lib/client/store"

const reply = (status: number, body: string) => vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status, headers: { "content-type": "application/json" } })))
afterEach(() => vi.unstubAllGlobals())

describe("client api()", () => {
  it("returns the parsed body on success and sends the key", async () => {
    reply(200, '{"live":[]}')
    expect(await api<{ live: unknown[] }>("/api/assets/1", { key: "k" })).toEqual({ live: [] })
    const init = (fetch as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0][1]
    expect(new Headers(init.headers).get("x-nihility-key")).toBe("k")
  })
  it("turns a server error into its plain message and code", async () => {
    reply(422, '{"error":"Type 1 to 40 characters","code":"BAD_QUERY"}')
    await expect(api("/x")).rejects.toMatchObject({ status: 422, code: "BAD_QUERY", message: "Type 1 to 40 characters" })
  })
  it("treats a body cut off mid-read as a failure, not as empty data", async () => {
    reply(200, '{"live":[')
    await expect(api("/x")).rejects.toMatchObject({ code: "CUT_OFF" })
  })
  it("says the server could not be reached when the network fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("NetworkError"))))
    await expect(api("/x")).rejects.toMatchObject({ code: "OFFLINE" })
  })
})
