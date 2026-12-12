import { describe, expect, it } from "vitest"

import { verifyCentaurSignature } from "@/lib/signature"

// Test vectors published at docs.centaur.io/guides/rest/webhooks#test-vectors
const PREV = "whsec_AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8"
const NEW = "whsec_ICEiIyQlJicoKSorLC0uLzAxMjM0NTY3ODk6Ozw9Pj8"
const BODY = '{"id":"01a0e77a-0a10-79f4-94ae-460be7c2ff7f","type":"trade_event.created"}'
const HEADER =
  "t=1759658400,v1=9d900da8b33831c814b94d20ac9baa0f1b532b0dbf7ebfb33b72b250a203c95a,v1=9ddbc989941745c3b41bf8003a840bed37c2a755e9a9af58f14eef7b6140e11e"
const NOW = 1759658400000

describe("Centaur-Signature", () => {
  it("accepts the published vector with the new secret", () => {
    expect(verifyCentaurSignature({ header: HEADER, rawBody: BODY, secrets: [NEW], now: NOW })).toBe(true)
  })
  it("accepts the published vector with the previous secret", () => {
    expect(verifyCentaurSignature({ header: HEADER, rawBody: BODY, secrets: [PREV], now: NOW })).toBe(true)
  })
  it("refuses a body with one byte changed", () => {
    expect(verifyCentaurSignature({ header: HEADER, rawBody: BODY.replace("created", "creatEd"), secrets: [NEW], now: NOW })).toBe(false)
  })
  it("refuses a stale timestamp (more than 300 s off)", () => {
    expect(verifyCentaurSignature({ header: HEADER, rawBody: BODY, secrets: [NEW], now: NOW + 301_000 })).toBe(false)
  })
  it("refuses an unknown secret, a missing header and a header without signatures", () => {
    expect(verifyCentaurSignature({ header: HEADER, rawBody: BODY, secrets: ["whsec_other"], now: NOW })).toBe(false)
    expect(verifyCentaurSignature({ header: null, rawBody: BODY, secrets: [NEW], now: NOW })).toBe(false)
    expect(verifyCentaurSignature({ header: "t=1759658400", rawBody: BODY, secrets: [NEW], now: NOW })).toBe(false)
  })
})
