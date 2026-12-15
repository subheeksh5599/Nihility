import { describe, expect, it } from "vitest"

import { tgParts } from "@/lib/tg-parts"

describe("tgParts", () => {
  it("reads bold, links, breaks and escaped text", () => {
    expect(tgParts(`<b>Proven wrong: a reason you hold has ended</b>\n\nAI &amp; chips &lt;3\n<a href="https://nihility-app.vercel.app/dashboard/reason/7">See why</a>`)).toEqual([
      { kind: "bold", text: "Proven wrong: a reason you hold has ended" },
      { kind: "break" },
      { kind: "break" },
      { kind: "text", text: "AI & chips <3" },
      { kind: "break" },
      { kind: "link", text: "See why", href: "https://nihility-app.vercel.app/dashboard/reason/7" },
    ])
  })

  it("keeps anything that is not a bold or an http(s) link as plain text", () => {
    const parts = tgParts(`<a href="javascript:alert(1)">x</a><img src=x onerror=1><i>y</i>`)
    expect(parts.every((p) => p.kind === "text")).toBe(true)
    expect(parts.map((p) => (p.kind === "text" ? p.text : "")).join("")).toBe(`<a href="javascript:alert(1)">x</a><img src=x onerror=1><i>y</i>`)
  })

  it("reads an http link too, so a local copy shows its link as a link", () => {
    expect(tgParts(`<a href="http://localhost:3000/dashboard/reason/7">See why</a>`)).toEqual([{ kind: "link", text: "See why", href: "http://localhost:3000/dashboard/reason/7" }])
  })

  it("decodes &amp; once, never twice", () => {
    expect(tgParts("&amp;lt;")).toEqual([{ kind: "text", text: "&lt;" }])
  })
})
