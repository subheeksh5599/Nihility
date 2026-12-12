import { after, NextResponse } from "next/server"

import { db } from "@/lib/db"
import { fail } from "@/lib/http"
import { notifyAdopters, recordEvent, type ReasonEvent } from "@/lib/alerts"
import { verifyCentaurSignature } from "@/lib/signature"

export const dynamic = "force-dynamic"

interface Envelope {
  id: string
  type: string
  test?: boolean
  data?: {
    id?: number
    assetId?: number
    side?: string
    title?: string
    importance?: number
    backerCount?: number
    end?: { at?: string; reason?: string; silence?: boolean }
  }
}

function secrets(): string[] {
  return [process.env.CENTAUR_WEBHOOK_SECRET, process.env.CENTAUR_WEBHOOK_SECRET_PREVIOUS].filter((s): s is string => Boolean(s?.trim())).map((s) => s.trim())
}

/**
 * Centaur thesis webhooks. Verified on the raw body before parsing, deduplicated on the
 * envelope id, answered fast; the Telegram sends run after the response.
 */
export async function POST(req: Request) {
  const raw = await req.text()
  if (raw.length > 256 * 1024) return fail(413, "TOO_LARGE", "Body too large")
  if (!secrets().length) return fail(503, "NO_SECRET", "CENTAUR_WEBHOOK_SECRET is not set")
  if (!verifyCentaurSignature({ header: req.headers.get("centaur-signature"), rawBody: raw, secrets: secrets() })) {
    return fail(401, "BAD_SIGNATURE", "Signature missing, stale or wrong")
  }
  let env: Envelope
  try {
    env = JSON.parse(raw) as Envelope
  } catch {
    return fail(400, "BAD_JSON", "Body is not JSON")
  }
  if (typeof env.id !== "string" || !env.id) return fail(400, "NO_ID", "Envelope has no id")

  const sql = db()
  if (env.test || env.type !== "thesis.ended" || typeof env.data?.id !== "number") {
    // test deliveries and other types are logged once and acknowledged
    await sql`INSERT INTO events (id, source, kind, title) VALUES (${env.id}, 'webhook', ${env.test ? "test" : env.type === "thesis.created" ? "created" : "test"}, ${env.type}) ON CONFLICT (id) DO NOTHING`
    return NextResponse.json({ ok: true, stored: env.type })
  }

  const d = env.data
  const ev: ReasonEvent = {
    id: env.id,
    source: "webhook",
    kind: "ended",
    thesisId: d.id!,
    assetId: d.assetId ?? null,
    title: d.title ?? "",
    side: d.side ?? "",
    horizon: null,
    endReason: d.end?.reason ?? null,
    endAt: d.end?.at ?? null,
    backerCount: d.backerCount ?? null,
  }
  const fresh = await recordEvent(ev)
  if (!fresh) return NextResponse.json({ ok: true, duplicate: true })
  after(async () => {
    await notifyAdopters(ev)
    await sql`UPDATE adoptions SET last_state = 'ended', last_reason = ${ev.endReason}, last_end_at = ${ev.endAt}, checked_at = now() WHERE thesis_id = ${ev.thesisId}`
  })
  return NextResponse.json({ ok: true })
}
