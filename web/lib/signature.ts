import { createHmac, timingSafeEqual } from "node:crypto"

export const TOLERANCE_SECONDS = 5 * 60

/**
 * Verify a `Centaur-Signature: t=<unix>,v1=<hex>[,v1=<hex>]` header against the raw body,
 * as documented at docs.centaur.io/guides/rest/webhooks#verify-signatures.
 * Accepts any of `secrets` (both old and new during a 24 h rotation).
 */
export function verifyCentaurSignature({ header, rawBody, secrets, now = Date.now() }: { header: string | null; rawBody: string | Buffer; secrets: string[]; now?: number }): boolean {
  if (!header || !secrets.length) return false
  let timestamp: number | undefined
  const signatures: Buffer[] = []
  for (const entry of header.split(",")) {
    const [k, v = ""] = entry.trim().split("=")
    if (k === "t" && /^\d+$/.test(v)) timestamp = Number(v)
    if (k === "v1" && /^[0-9a-f]+$/i.test(v)) signatures.push(Buffer.from(v, "hex"))
  }
  if (timestamp === undefined || !Number.isInteger(timestamp)) return false
  if (Math.abs(now / 1000 - timestamp) > TOLERANCE_SECONDS) return false
  return secrets.some((secret) => {
    const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest()
    return signatures.some((sig) => sig.length === expected.length && timingSafeEqual(sig, expected))
  })
}

/** Constant-time compare of two shared secrets (Telegram's secret_token header, the cron bearer). */
export function sameSecret(given: string | null | undefined, expected: string | null | undefined): boolean {
  if (!given || !expected) return false
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}
