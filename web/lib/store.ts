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
  const [holdings, adoptions, chats, settings, notes, follows, emails] = await Promise.all([
    sql`SELECT asset_id, symbol, name, logo_url, added_at FROM holdings WHERE profile_id = ${id} ORDER BY added_at`,
    sql`SELECT * FROM adoptions WHERE profile_id = ${id} ORDER BY adopted_at`,
    sql`SELECT username, linked_at FROM telegram_chats WHERE profile_id = ${id}`,
    sql`SELECT digest, early_warnings, follow_moves, digest_hour, tz FROM settings WHERE profile_id = ${id}`,
    sql`SELECT asset_id, body, review_on::text AS review_on, updated_at FROM notes WHERE profile_id = ${id} ORDER BY updated_at`,
    sql`SELECT trader_id, trader_name, followed_at FROM follows WHERE profile_id = ${id} ORDER BY followed_at`,
    sql`SELECT email, confirmed_at, confirm_sent_at FROM email_subs WHERE profile_id = ${id}`,
  ])
  const em = emails[0] as Row | undefined
  const st = settings[0] as Row | undefined
  const day = (v: unknown) => (v == null ? null : v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10))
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
    settings: {
      digest: ((st?.digest as string) ?? "changes") as ProfileView["settings"]["digest"],
      hour: st ? Number(st.digest_hour) : 9,
      tz: st ? String(st.tz) : null,
      earlyWarnings: st ? Boolean(st.early_warnings) : true,
      followMoves: st ? Boolean(st.follow_moves) : true,
    },
    notes: notes.map((n: Row) => ({ assetId: Number(n.asset_id), body: String(n.body), reviewOn: day(n.review_on), updatedAt: iso(n.updated_at)! })),
    follows: follows.map((f: Row) => ({ traderId: Number(f.trader_id), traderName: String(f.trader_name), followedAt: iso(f.followed_at)! })),
    email: em ? { address: String(em.email), confirmed: em.confirmed_at != null, confirmedAt: iso(em.confirmed_at), sentAt: iso(em.confirm_sent_at) } : null,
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
    email: { configured: Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM) },
    webhook: { secretSet: Boolean(process.env.CENTAUR_WEBHOOK_SECRET), lastDelivery },
    dailyRun: { lastRun, summary },
  }
}

export async function saveSettings(id: string, v: { digest: string; earlyWarnings: boolean; followMoves: boolean; hour: number; tz: string }) {
  await db()`INSERT INTO settings (profile_id, digest, early_warnings, follow_moves, digest_hour, tz) VALUES (${id}, ${v.digest}, ${v.earlyWarnings}, ${v.followMoves}, ${v.hour}, ${v.tz})
    ON CONFLICT (profile_id) DO UPDATE SET digest = EXCLUDED.digest, early_warnings = EXCLUDED.early_warnings, follow_moves = EXCLUDED.follow_moves,
      digest_hour = EXCLUDED.digest_hour, tz = EXCLUDED.tz, updated_at = now()`
}

export async function saveNote(id: string, assetId: number, body: string, reviewOn: string | null) {
  const sql = db()
  if (!body.trim()) {
    await sql`DELETE FROM notes WHERE profile_id = ${id} AND asset_id = ${assetId}`
    return
  }
  await sql`INSERT INTO notes (profile_id, asset_id, body, review_on) VALUES (${id}, ${assetId}, ${body}, ${reviewOn})
    ON CONFLICT (profile_id, asset_id) DO UPDATE SET body = EXCLUDED.body, review_on = EXCLUDED.review_on, reminded_on = NULL, updated_at = now()`
}

export async function follow(id: string, traderId: number, traderName: string) {
  await db()`INSERT INTO follows (profile_id, trader_id, trader_name) VALUES (${id}, ${traderId}, ${traderName}) ON CONFLICT DO NOTHING`
}

export async function unfollow(id: string, traderId: number) {
  await db()`DELETE FROM follows WHERE profile_id = ${id} AND trader_id = ${traderId}`
}

/** Claim today's one rating of `target` for this holder; false when it was already sent today. */
export async function claimFeedback(id: string, target: string): Promise<boolean> {
  const rows = await db()`INSERT INTO feedback_sent (profile_id, target, day) VALUES (${id}, ${target}, (now() AT TIME ZONE 'UTC')::date)
    ON CONFLICT DO NOTHING RETURNING target`
  return rows.length > 0
}

/** Give the claim back when Centaur did not record the rating, so the holder can try again. */
export async function releaseFeedback(id: string, target: string) {
  await db()`DELETE FROM feedback_sent WHERE profile_id = ${id} AND target = ${target} AND day = (now() AT TIME ZONE 'UTC')::date`
}

/** Everything stored under this key, for download. */
export async function exportData(id: string) {
  const sql = db()
  const [profile, notifications] = await Promise.all([
    profileView(id),
    sql`SELECT event_id, sent_at, ok, error FROM notifications WHERE profile_id = ${id} ORDER BY sent_at DESC LIMIT 500`,
  ])
  return { exportedAt: new Date().toISOString(), ...profile, notifications }
}

export async function deleteProfile(id: string) {
  await db()`DELETE FROM profiles WHERE id = ${id}`
}

/** Sets (or changes) the address; returns the plain confirm token to mail. Confirmation resets on a change. */
export async function setEmail(id: string, email: string, confirmToken: string, unsubToken: string) {
  const sql = db()
  const prior = await sql`SELECT email, confirmed_at, confirm_sent_at FROM email_subs WHERE profile_id = ${id}`
  const same = prior.length > 0 && String(prior[0].email).toLowerCase() === email.toLowerCase()
  const hash = profileIdFor(confirmToken)
  if (same && prior[0].confirmed_at) return { already: true as const }
  await sql`INSERT INTO email_subs (profile_id, email, confirm_hash, confirm_sent_at, confirmed_at, unsub_token)
    VALUES (${id}, ${email}, ${hash}, now(), NULL, ${unsubToken})
    ON CONFLICT (profile_id) DO UPDATE SET email = EXCLUDED.email, confirm_hash = EXCLUDED.confirm_hash, confirm_sent_at = now(), confirmed_at = NULL, unsub_token = EXCLUDED.unsub_token`
  return { already: false as const }
}

/** Seconds since the last confirmation email for this profile, or null. */
export async function lastConfirmSent(id: string): Promise<number | null> {
  const r = await db()`SELECT extract(epoch FROM now() - confirm_sent_at)::int AS s FROM email_subs WHERE profile_id = ${id}`
  return r.length && r[0].s != null ? Number(r[0].s) : null
}

export async function confirmEmail(token: string): Promise<boolean> {
  const hash = profileIdFor(token)
  const r = await db()`UPDATE email_subs SET confirmed_at = now(), confirm_hash = NULL
    WHERE confirm_hash = ${hash} AND confirm_sent_at > now() - interval '7 days' RETURNING profile_id`
  return r.length > 0
}

export async function unsubscribe(token: string): Promise<boolean> {
  const r = await db()`DELETE FROM email_subs WHERE unsub_token = ${token} RETURNING profile_id`
  return r.length > 0
}

export async function removeEmail(id: string) {
  await db()`DELETE FROM email_subs WHERE profile_id = ${id}`
}

export async function emailFor(id: string) {
  const r = await db()`SELECT email, confirmed_at, unsub_token FROM email_subs WHERE profile_id = ${id}`
  return (r[0] as Row | undefined) ?? null
}

/**
 * A visit makes a profile before anything is saved; ones that stayed empty for `days` are dropped.
 * Anything stored (a holding, a reason, a note, a follow, a channel) keeps a profile forever; a saved
 * time zone alone does not, since the browser sends it on its own.
 */
export async function pruneEmptyProfiles(days = 30): Promise<number> {
  const r = await db()`DELETE FROM profiles p WHERE p.created_at < now() - make_interval(days => ${days})
    AND NOT EXISTS (SELECT 1 FROM holdings x WHERE x.profile_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM adoptions x WHERE x.profile_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM notes x WHERE x.profile_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM follows x WHERE x.profile_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM telegram_chats x WHERE x.profile_id = p.id)
    AND NOT EXISTS (SELECT 1 FROM email_subs x WHERE x.profile_id = p.id)
    RETURNING p.id`
  return r.length
}
