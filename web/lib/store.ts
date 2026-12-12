import "server-only"

import { db, profileIdFor } from "./db"
import type { ProfileView, RecordRow, StatusView } from "./view-types"
import { botUsername } from "./telegram"

type Row = Record<string, unknown>
const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v == null ? null : String(v))

export async function ensureProfile(key: string): Promise<string> {
  const id = profileIdFor(key)
  await db()`INSERT INTO profiles (id) VALUES (${id}) ON CONFLICT (id) DO NOTHING`
  return id
}

export async function profileView(id: string): Promise<ProfileView> {
  const sql = db()
  const [holdings, adoptions, chats] = await Promise.all([
    sql`SELECT asset_id, symbol, name, logo_url, added_at FROM holdings WHERE profile_id = ${id} ORDER BY added_at`,
    sql`SELECT * FROM adoptions WHERE profile_id = ${id} ORDER BY adopted_at`,
    sql`SELECT username, linked_at FROM telegram_chats WHERE profile_id = ${id}`,
  ])
  return {
    holdings: holdings.map((h: Row) => ({ assetId: Number(h.asset_id), symbol: String(h.symbol), name: String(h.name), logoUrl: (h.logo_url as string) ?? null, addedAt: iso(h.added_at)! })),
    adoptions: adoptions.map((a: Row) => ({
      thesisId: Number(a.thesis_id),
      assetId: Number(a.asset_id),
      title: String(a.title),
      side: a.side as ProfileView["adoptions"][number]["side"],
      horizon: (a.horizon as string) ?? null,
      adoptedAt: iso(a.adopted_at)!,
      lastState: a.last_state === "ended" ? "ended" : "live",
      lastReason: (a.last_reason as string) ?? null,
      lastEndAt: iso(a.last_end_at),
      checkedAt: iso(a.checked_at),
    })),
    telegram: { linked: chats.length > 0, username: (chats[0]?.username as string) ?? null, linkedAt: iso(chats[0]?.linked_at) },
  }
}

export async function addHolding(id: string, h: { assetId: number; symbol: string; name: string; logoUrl: string | null }) {
  await db()`INSERT INTO holdings (profile_id, asset_id, symbol, name, logo_url) VALUES (${id}, ${h.assetId}, ${h.symbol}, ${h.name}, ${h.logoUrl})
    ON CONFLICT (profile_id, asset_id) DO NOTHING`
}

export async function removeHolding(id: string, assetId: number) {
  const sql = db()
  await sql`DELETE FROM adoptions WHERE profile_id = ${id} AND asset_id = ${assetId}`
  await sql`DELETE FROM holdings WHERE profile_id = ${id} AND asset_id = ${assetId}`
}

export async function adopt(
  id: string,
  a: { thesisId: number; assetId: number; title: string; side: string; horizon: string | null; ended: boolean; endReason: string | null; endAt: string | null }
) {
  await db()`INSERT INTO adoptions (profile_id, thesis_id, asset_id, title, side, horizon, last_state, last_reason, last_end_at, checked_at)
    VALUES (${id}, ${a.thesisId}, ${a.assetId}, ${a.title}, ${a.side}, ${a.horizon}, ${a.ended ? "ended" : "live"}, ${a.endReason}, ${a.endAt}, now())
    ON CONFLICT (profile_id, thesis_id) DO NOTHING`
}

export async function unadopt(id: string, thesisId: number) {
  await db()`DELETE FROM adoptions WHERE profile_id = ${id} AND thesis_id = ${thesisId}`
}

export async function recordRows(limit = 200): Promise<RecordRow[]> {
  const rows = await db()`SELECT * FROM events WHERE kind IN ('ended','reopened') ORDER BY received_at DESC LIMIT ${limit}`
  return rows.map((r: Row) => ({
    id: String(r.id),
    source: r.source as RecordRow["source"],
    kind: r.kind as RecordRow["kind"],
    thesisId: r.thesis_id == null ? null : Number(r.thesis_id),
    assetId: r.asset_id == null ? null : Number(r.asset_id),
    title: (r.title as string) ?? null,
    side: (r.side as string) ?? null,
    endReason: (r.end_reason as string) ?? null,
    endAt: iso(r.end_at),
    backerCount: r.backer_count == null ? null : Number(r.backer_count),
    adoptedBy: Number(r.adopted_by ?? 0),
    receivedAt: iso(r.received_at)!,
  }))
}

export async function statusView(): Promise<StatusView> {
  const hasDb = Boolean(process.env.DATABASE_URL)
  let lastDelivery: string | null = null
  let lastRun: string | null = null
  let summary: Record<string, unknown> | null = null
  if (hasDb) {
    const sql = db()
    const [d, r] = await Promise.all([
      sql`SELECT max(received_at) AS at FROM events WHERE source = 'webhook'`,
      sql`SELECT started_at, summary FROM runs WHERE job = 'daily' ORDER BY id DESC LIMIT 1`,
    ])
    lastDelivery = iso(d[0]?.at)
    lastRun = iso(r[0]?.started_at)
    summary = (r[0]?.summary as Record<string, unknown>) ?? null
  }
  return {
    centaur: Boolean(process.env.CENTAUR_API_KEY),
    database: hasDb,
    telegram: { configured: Boolean(process.env.TELEGRAM_BOT_TOKEN), username: await botUsername() },
    webhook: { secretSet: Boolean(process.env.CENTAUR_WEBHOOK_SECRET), lastDelivery },
    dailyRun: { lastRun, summary },
  }
}
