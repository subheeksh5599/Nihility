import "server-only"

import { assetsByIds, thesisDetail, traderEvents } from "./centaur/client"
import { db } from "./db"
import { composeRoundup, endLabel, formatDay, horizonLabel, reasonChange, shouldAlert, statusChange, weakening, type DigestMode, type RoundupInput } from "./rules"
import { deliver } from "./deliver"
import { emailReady } from "./email"
import { botToken, esc, reasonLink, siteUrl } from "./telegram"

type Row = Record<string, unknown>

/** True when at least one channel can send; jobs skip their reads otherwise. */
const anyChannel = () => Boolean(botToken()) || emailReady()

export function subjectFor(e: ReasonEvent): string {
  return e.kind === "reopened" ? `Reads live again: ${e.title}` : `${endLabel(e.endReason)}: ${e.title}`
}

export interface ReasonEvent {
  id: string
  source: "webhook" | "daily"
  kind: "ended" | "reopened"
  thesisId: number
  assetId: number | null
  title: string
  side: string
  horizon: string | null
  endReason: string | null
  endAt: string | null
  backerCount: number | null
}

/** Store the event once (dedup on id). Returns false when it was already seen. */
export async function recordEvent(e: ReasonEvent): Promise<boolean> {
  const sql = db()
  const adopted = await sql`SELECT count(*)::int AS n FROM adoptions WHERE thesis_id = ${e.thesisId}`
  const inserted = await sql`INSERT INTO events (id, source, kind, thesis_id, asset_id, title, side, end_reason, end_at, backer_count, adopted_by)
    VALUES (${e.id}, ${e.source}, ${e.kind}, ${e.thesisId}, ${e.assetId}, ${e.title}, ${e.side}, ${e.endReason}, ${e.endAt}, ${e.backerCount}, ${adopted[0].n})
    ON CONFLICT (id) DO NOTHING RETURNING id`
  return inserted.length > 0
}

export function messageFor(e: ReasonEvent, adoptedHorizon: string | null): string {
  const link = reasonLink(e.thesisId)
  if (e.kind === "reopened") {
    return [
      `<b>A reason you hold reads live again</b>`,
      ``,
      `${esc(e.title)}`,
      ``,
      `It had ended; Centaur's latest daily read shows it live. Nothing to do, this is a follow-up.`,
      `<a href="${link}">Open the reason</a>`,
    ].join("\n")
  }
  const lines = [
    `<b>${esc(endLabel(e.endReason))}: a reason you hold has ended</b>`,
    ``,
    `${esc(e.title)}`,
    ``,
    `Ended as of ${esc(formatDay(e.endAt))}. ${e.backerCount != null ? `${e.backerCount} ${e.backerCount === 1 ? "trader" : "traders"} backed it.` : ""}`,
  ]
  if (adoptedHorizon) lines.push(`Your time frame: ${esc(horizonLabel(adoptedHorizon))}.`)
  lines.push(`<a href="${link}">See why, the sources, and who still holds</a>`)
  return lines.join("\n")
}

/** Send the event to every linked chat whose owner adopted the reason. One row per (event, profile). */
export async function notifyAdopters(e: ReasonEvent, prevState: "live" | "ended" = e.kind === "ended" ? "live" : "ended"): Promise<{ sent: number; failed: number; skipped: number }> {
  const sql = db()
  const rows = await sql`SELECT a.profile_id, a.horizon, c.chat_id, em.email, em.unsub_token FROM adoptions a
    LEFT JOIN telegram_chats c ON c.profile_id = a.profile_id
    LEFT JOIN email_subs em ON em.profile_id = a.profile_id AND em.confirmed_at IS NOT NULL
    LEFT JOIN notifications n ON n.event_id = ${e.id} AND n.profile_id = a.profile_id
    WHERE a.thesis_id = ${e.thesisId} AND a.last_state = ${prevState} AND n.event_id IS NULL
      AND (c.chat_id IS NOT NULL OR em.email IS NOT NULL)`
  let sent = 0
  let failed = 0
  let skipped = 0
  for (const r of rows as Row[]) {
    if (e.kind === "ended" && !shouldAlert(r.horizon as string | null, e.horizon)) {
      skipped += 1
      continue
    }
    const d = await deliver(r, { subject: subjectFor(e), html: messageFor(e, r.horizon as string | null) })
    await sql`INSERT INTO notifications (event_id, profile_id, ok, error) VALUES (${e.id}, ${r.profile_id as string}, ${d.ok}, ${d.errors.join("; ").slice(0, 300) || null}) ON CONFLICT DO NOTHING`
    if (d.ok) sent += 1
    else failed += 1
  }
  return { sent, failed, skipped }
}

/**
 * The daily job: re-read every adopted reason fresh, snapshot it, and turn any
 * live→ended or ended→live change into an event. Covers reopens, which no webhook announces,
 * and ends missed while the webhook was down.
 */
export async function dailyCheck(limit = 300) {
  const sql = db()
  const day = new Date().toISOString().slice(0, 10)
  const theses = await sql`SELECT thesis_id, max(last_state) AS last_state FROM adoptions GROUP BY thesis_id ORDER BY min(checked_at) NULLS FIRST LIMIT ${limit}`
  const summary = { checked: 0, ended: 0, reopened: 0, sent: 0, failed: 0, errors: 0, warnings: 0 }
  for (const row of theses as Row[]) {
    const thesisId = Number(row.thesis_id)
    try {
      const d = await thesisDetail(thesisId, 50, 0)
      const t = d.thesis
      summary.checked += 1
      const ended = Boolean(t.end)
      const onSide = t.side === "long" || t.side === "short" ? d.backers.items.filter((b) => b.holding?.direction === t.side).length : null
      const prev = await sql`SELECT holders_on_side FROM snapshots WHERE thesis_id = ${thesisId} AND day < ${day} ORDER BY day DESC LIMIT 1`
      await sql`INSERT INTO snapshots (thesis_id, day, state, status, importance, backer_count, holders_on_side) VALUES (${thesisId}, ${day}, ${ended ? "ended" : "live"}, ${t.status}, ${t.importance}, ${t.backerCount}, ${onSide})
        ON CONFLICT (thesis_id, day) DO UPDATE SET state = EXCLUDED.state, status = EXCLUDED.status, importance = EXCLUDED.importance, backer_count = EXCLUDED.backer_count, holders_on_side = EXCLUDED.holders_on_side`
      const before = prev.length ? (prev[0].holders_on_side as number | null) : null
      if (!ended && onSide != null && weakening(before, onSide)) {
        summary.warnings += await sendEarlyWarning({ thesisId, title: t.title, side: t.side, before: before!, now: onSide, day })
      }
      const prevRows = await sql`SELECT DISTINCT last_state FROM adoptions WHERE thesis_id = ${thesisId}`
      for (const p of prevRows as Row[]) {
        const change = statusChange(p.last_state === "ended" ? "ended" : "live", ended)
        if (!change) continue
        const ev: ReasonEvent = {
          id: `daily:${change}:${thesisId}:${change === "ended" ? (t.end?.at ?? day).slice(0, 10) : day}`,
          source: "daily",
          kind: change,
          thesisId,
          assetId: t.assetId ?? null,
          title: t.title,
          side: t.side,
          horizon: t.horizon,
          endReason: t.end?.reason ?? null,
          endAt: t.end?.at ?? null,
          backerCount: t.backerCount,
        }
        await recordEvent(ev)
        const n = await notifyAdopters(ev)
        summary[change] += 1
        summary.sent += n.sent
        summary.failed += n.failed
      }
      await sql`UPDATE adoptions SET last_state = ${ended ? "ended" : "live"}, last_reason = ${t.end?.reason ?? null}, last_end_at = ${t.end?.at ?? null}, checked_at = now(), title = ${t.title}
        WHERE thesis_id = ${thesisId}`
    } catch {
      summary.errors += 1
    }
  }
  return summary
}

/** Queue one round-up line for a holder; the same key never queues twice. */
async function queue(profileId: string, key: string, kind: "warning" | "move" | "reminder", line: string) {
  const r = await db()`INSERT INTO pending (profile_id, key, kind, line) VALUES (${profileId}, ${key}, ${kind}, ${line})
    ON CONFLICT (profile_id, key) DO NOTHING RETURNING key`
  return r.length
}

/** Backers leaving waits for the holder's hour, once per reason per day, for holders who left them on. */
async function sendEarlyWarning(w: { thesisId: number; title: string; side: string; before: number; now: number; day: string }) {
  const sql = db()
  const rows = await sql`SELECT a.profile_id FROM adoptions a
    LEFT JOIN settings st ON st.profile_id = a.profile_id
    WHERE a.thesis_id = ${w.thesisId} AND a.last_state = 'live' AND coalesce(st.early_warnings, true)`
  let queued = 0
  for (const r of rows as Row[]) {
    queued += await queue(
      String(r.profile_id),
      `warn:${w.thesisId}:${w.day}`,
      "warning",
      `• <a href="${reasonLink(w.thesisId)}">${esc(w.title)}</a>: traders holding ${esc(w.side)} went from ${w.before} to ${w.now} in a day. Still live; Centaur has not ended it.`
    )
  }
  return queued
}

const MOVE: Record<string, string> = { open: "opened", add: "added to", reduce: "trimmed", close: "closed" }

/** Opens, adds, trims and closes by followed traders since the last read, queued for each follower's round-up. */
export async function sendFollowedMoves() {
  const sql = db()
  const traders = (await sql`SELECT DISTINCT f.trader_id, f.trader_name, tc.seen_until FROM follows f LEFT JOIN trader_cursor tc ON tc.trader_id = f.trader_id`) as Row[]
  if (!traders.length) return { moves: 0, moveMessages: 0 }
  const now = new Date().toISOString()
  const dayAgo = new Date(Date.now() - 86400_000).toISOString()
  const byTrader = new Map<number, { name: string; events: Awaited<ReturnType<typeof traderEvents>> }>()
  for (let i = 0; i < traders.length; i += 20) {
    const chunk = traders.slice(i, i + 20)
    const since = chunk.map((t) => (t.seen_until ? new Date(t.seen_until as string).toISOString() : dayAgo)).sort()[0]
    const events = await traderEvents(chunk.map((t) => Number(t.trader_id)), since)
    for (const t of chunk) {
      const from = t.seen_until ? new Date(t.seen_until as string).toISOString() : dayAgo
      byTrader.set(Number(t.trader_id), { name: String(t.trader_name), events: events.filter((e) => e.traderId === Number(t.trader_id) && e.timeOfEvent > from && MOVE[e.type]) })
    }
  }
  for (const t of traders) await sql`INSERT INTO trader_cursor (trader_id, seen_until) VALUES (${Number(t.trader_id)}, ${now}) ON CONFLICT (trader_id) DO UPDATE SET seen_until = EXCLUDED.seen_until`
  const all = [...byTrader.values()].flatMap((v) => v.events)
  if (!all.length) return { moves: 0, moveMessages: 0 }
  const names = new Map((await assetsByIds(all.map((e) => e.assetId))).map((a) => [a.id, a.symbol]))
  const followers = (await sql`SELECT f.profile_id, array_agg(f.trader_id) AS ids FROM follows f
    LEFT JOIN settings st ON st.profile_id = f.profile_id
    WHERE coalesce(st.follow_moves, true) GROUP BY f.profile_id`) as Row[]
  let moveMessages = 0
  for (const f of followers) {
    for (const id of f.ids as number[]) {
      const t = byTrader.get(Number(id))
      for (const e of t?.events ?? []) {
        moveMessages += await queue(
          String(f.profile_id),
          `move:${e.id}`,
          "move",
          `• ${esc(t!.name)} ${MOVE[e.type]} a ${e.direction ?? ""} on ${esc(names.get(e.assetId) ?? `asset ${e.assetId}`)}${e.price != null ? ` at ${e.price}` : ""}, ${formatDay(e.timeOfEvent)}`
        )
      }
    }
  }
  return { moves: all.length, moveMessages }
}

/** A holder's own note comes back in the round-up on the day they asked for. */
export async function sendNoteReminders() {
  const sql = db()
  const today = new Date().toISOString().slice(0, 10)
  const due = (await sql`SELECT n.profile_id, n.asset_id, n.body, n.review_on::text AS review_on, h.name FROM notes n
    JOIN holdings h ON h.profile_id = n.profile_id AND h.asset_id = n.asset_id
    WHERE n.review_on <= ${today} AND (n.reminded_on IS NULL OR n.reminded_on < n.review_on)`) as Row[]
  let reminders = 0
  for (const n of due) {
    reminders += await queue(
      String(n.profile_id),
      `note:${n.asset_id}:${n.review_on}`,
      "reminder",
      `• <b>${esc(String(n.name))}</b>, in your words: <i>${esc(String(n.body).slice(0, 600))}</i> Still true? <a href="${siteUrl()}/dashboard/asset/${n.asset_id}">Open ${esc(String(n.name))}</a>`
    )
    await sql`UPDATE notes SET reminded_on = ${today} WHERE profile_id = ${n.profile_id as string} AND asset_id = ${Number(n.asset_id)}`
  }
  return { reminders }
}

/**
 * The hourly sender. For every holder whose own hour has come today and who has not had a round-up
 * today, build one message from what is new and send it; send nothing when nothing is new.
 * Late runs still deliver: the test is "hour reached and not yet sent today", not "this exact hour".
 */
export async function sendRoundups() {
  if (!anyChannel()) return { roundups: 0, quiet: 0, roundupFailed: 0 }
  const sql = db()
  const due = (await sql`SELECT p.id AS profile_id, c.chat_id, em.email, em.unsub_token,
      coalesce(st.digest, 'changes') AS digest, coalesce(st.digest_hour, 9) AS hour, coalesce(st.tz, 'UTC') AS tz,
      (now() AT TIME ZONE coalesce(st.tz, 'UTC'))::date::text AS local_day,
      extract(isodow FROM now() AT TIME ZONE coalesce(st.tz, 'UTC'))::int AS local_dow
    FROM profiles p
    LEFT JOIN telegram_chats c ON c.profile_id = p.id
    LEFT JOIN email_subs em ON em.profile_id = p.id AND em.confirmed_at IS NOT NULL
    LEFT JOIN settings st ON st.profile_id = p.id
    WHERE (c.chat_id IS NOT NULL OR em.email IS NOT NULL)
      AND extract(hour FROM now() AT TIME ZONE coalesce(st.tz, 'UTC')) >= coalesce(st.digest_hour, 9)
      AND (st.last_roundup_on IS NULL OR st.last_roundup_on < (now() AT TIME ZONE coalesce(st.tz, 'UTC'))::date)`) as Row[]
  let roundups = 0
  let quiet = 0
  let roundupFailed = 0
  for (const p of due) {
    const id = String(p.profile_id)
    const mode = String(p.digest) as DigestMode
    const [reasons, pend] = await Promise.all([
      sql`SELECT a.thesis_id, a.title, a.side, a.last_state, a.last_reason, a.last_end_at, a.seen_state, a.seen_backers, a.seen_holding,
          (SELECT backer_count FROM snapshots s WHERE s.thesis_id = a.thesis_id ORDER BY day DESC LIMIT 1) AS backers,
          (SELECT holders_on_side FROM snapshots s WHERE s.thesis_id = a.thesis_id ORDER BY day DESC LIMIT 1) AS holding
        FROM adoptions a WHERE a.profile_id = ${id} ORDER BY a.adopted_at`,
      sql`SELECT key, kind, line FROM pending WHERE profile_id = ${id} AND sent_at IS NULL ORDER BY created_at`,
    ])
    const num = (v: unknown) => (v == null ? null : Number(v))
    const changes: RoundupInput["changes"] = []
    for (const r of reasons as Row[]) {
      const change = reasonChange(
        { state: (r.seen_state as string) ?? null, backers: num(r.seen_backers), holding: num(r.seen_holding) },
        { state: String(r.last_state), backers: num(r.backers), holding: num(r.holding) },
        String(r.side)
      )
      if (change) changes.push({ title: String(r.title), url: reasonLink(Number(r.thesis_id)), change })
    }
    const summary = (reasons as Row[]).map((r) => ({
      title: String(r.title),
      url: reasonLink(Number(r.thesis_id)),
      state: r.last_state === "ended" ? `${endLabel(r.last_reason as string)} as of ${formatDay(r.last_end_at as string)}` : `live, ${r.backers ?? "?"} backers${r.holding != null ? `, ${r.holding} still holding ${r.side}` : ""}`,
    }))
    const lines = (kind: string) => (pend as Row[]).filter((x) => x.kind === kind).map((x) => String(x.line))
    const msg = composeRoundup({
      mode,
      isWeeklyDay: Number(p.local_dow) === 1,
      hour: Number(p.hour),
      settingsUrl: `${siteUrl()}/dashboard/alerts`,
      changes,
      summary,
      warnings: lines("warning"),
      moves: lines("move"),
      reminders: lines("reminder"),
    })
    // the baseline moves forward only for reasons the holder was told about (or first seen), so slow drift adds up
    const markSeen = async (onlyChanged: boolean) => {
      for (const r of reasons as Row[]) {
        const told = changes.some((c) => c.url === reasonLink(Number(r.thesis_id)))
        if (onlyChanged && !told && r.seen_state != null && r.seen_state === r.last_state) continue
        await sql`UPDATE adoptions SET seen_state = ${String(r.last_state)}, seen_backers = ${num(r.backers)}, seen_holding = ${num(r.holding)}
          WHERE profile_id = ${id} AND thesis_id = ${Number(r.thesis_id)}`
      }
    }
    if (!msg) {
      // nothing new: stay silent, and wait for tomorrow's hour rather than firing later today
      quiet += 1
      await markSeen(true)
      await sql`INSERT INTO settings (profile_id, last_roundup_on) VALUES (${id}, ${String(p.local_day)})
        ON CONFLICT (profile_id) DO UPDATE SET last_roundup_on = EXCLUDED.last_roundup_on`
      continue
    }
    const d = await deliver(p, msg)
    if (!d.ok) {
      roundupFailed += 1
      continue
    }
    roundups += 1
    await markSeen(mode !== "weekly")
    await sql`UPDATE pending SET sent_at = now() WHERE profile_id = ${id} AND sent_at IS NULL AND key = ANY(${(pend as Row[]).map((x) => String(x.key))})`
    await sql`INSERT INTO settings (profile_id, last_roundup_on) VALUES (${id}, ${String(p.local_day)})
      ON CONFLICT (profile_id) DO UPDATE SET last_roundup_on = EXCLUDED.last_roundup_on`
  }
  await sql`DELETE FROM pending WHERE sent_at < now() - interval '30 days'`
  return { roundups, quiet, roundupFailed }
}
