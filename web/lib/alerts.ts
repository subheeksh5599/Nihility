import "server-only"

import { assetsByIds, thesisDetail, traderEvents } from "./centaur/client"
import { db } from "./db"
import { endLabel, formatDay, horizonLabel, shouldAlert, statusChange, weakening } from "./rules"
import { deliver } from "./deliver"
import { emailReady } from "./email"
import { botToken, esc, reasonLink } from "./telegram"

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
    `Ended as of ${esc(formatDay(e.endAt))}. ${e.backerCount != null ? `${e.backerCount} traders backed it.` : ""}`,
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

/** Sends once per profile per reason per day, to adopters who left early warnings on. */
async function sendEarlyWarning(w: { thesisId: number; title: string; side: string; before: number; now: number; day: string }) {
  if (!anyChannel()) return 0
  const sql = db()
  const eventId = `warn:${w.thesisId}:${w.day}`
  const rows = await sql`SELECT a.profile_id, c.chat_id, em.email, em.unsub_token FROM adoptions a
    LEFT JOIN telegram_chats c ON c.profile_id = a.profile_id
    LEFT JOIN email_subs em ON em.profile_id = a.profile_id AND em.confirmed_at IS NOT NULL
    LEFT JOIN settings st ON st.profile_id = a.profile_id
    LEFT JOIN notifications n ON n.event_id = ${eventId} AND n.profile_id = a.profile_id
    WHERE a.thesis_id = ${w.thesisId} AND a.last_state = 'live' AND coalesce(st.early_warnings, true) AND n.event_id IS NULL
      AND (c.chat_id IS NOT NULL OR em.email IS NOT NULL)`
  let sent = 0
  for (const r of rows as Row[]) {
    const d = await deliver(r, {
      subject: `Early warning: ${w.title}`,
      html: `<b>Early warning</b>\n\n<a href="${reasonLink(w.thesisId)}">${esc(w.title)}</a>\n\nTraders holding ${esc(w.side)} on this reason went from ${w.before} to ${w.now} since the last read. The reason is still live; Centaur has not ended it.`,
    })
    await sql`INSERT INTO notifications (event_id, profile_id, ok, error) VALUES (${eventId}, ${r.profile_id as string}, ${d.ok}, ${d.errors.join("; ").slice(0, 300) || null}) ON CONFLICT DO NOTHING`
    if (d.ok) sent += 1
  }
  return sent
}

const MOVE: Record<string, string> = { open: "opened", add: "added to", reduce: "trimmed", close: "closed" }

/** Opens, adds, trims and closes by followed traders since the last run, one message per chat. */
export async function sendFollowedMoves() {
  if (!anyChannel()) return { moves: 0, moveMessages: 0 }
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
  const chats = (await sql`SELECT f.profile_id, c.chat_id, em.email, em.unsub_token, array_agg(f.trader_id) AS ids FROM follows f
    LEFT JOIN telegram_chats c ON c.profile_id = f.profile_id
    LEFT JOIN email_subs em ON em.profile_id = f.profile_id AND em.confirmed_at IS NOT NULL
    LEFT JOIN settings st ON st.profile_id = f.profile_id
    WHERE coalesce(st.follow_moves, true) AND (c.chat_id IS NOT NULL OR em.email IS NOT NULL)
    GROUP BY f.profile_id, c.chat_id, em.email, em.unsub_token`) as Row[]
  let moveMessages = 0
  for (const c of chats) {
    const lines: string[] = []
    for (const id of c.ids as number[]) {
      const t = byTrader.get(Number(id))
      for (const e of t?.events ?? []) {
        lines.push(`• ${esc(t!.name)} ${MOVE[e.type]} a ${e.direction ?? ""} on ${esc(names.get(e.assetId) ?? `asset ${e.assetId}`)}${e.price != null ? ` at ${e.price}` : ""}, ${formatDay(e.timeOfEvent)}`)
      }
    }
    if (!lines.length) continue
    const d = await deliver(c, { subject: `Moves by traders you follow (${lines.length})`, html: [`<b>Moves by traders you follow</b>`, ``, ...lines.slice(0, 30)].join("\n") })
    if (d.ok) moveMessages += 1
  }
  return { moves: all.length, moveMessages }
}

/** A reminder on the day a holder asked to look at their own reason again. */
export async function sendNoteReminders() {
  if (!anyChannel()) return { reminders: 0 }
  const sql = db()
  const today = new Date().toISOString().slice(0, 10)
  const due = (await sql`SELECT n.profile_id, n.asset_id, n.body, h.name, c.chat_id, em.email, em.unsub_token FROM notes n
    LEFT JOIN telegram_chats c ON c.profile_id = n.profile_id
    LEFT JOIN email_subs em ON em.profile_id = n.profile_id AND em.confirmed_at IS NOT NULL
    JOIN holdings h ON h.profile_id = n.profile_id AND h.asset_id = n.asset_id
    WHERE n.review_on <= ${today} AND (n.reminded_on IS NULL OR n.reminded_on < n.review_on)
      AND (c.chat_id IS NOT NULL OR em.email IS NOT NULL)`) as Row[]
  let reminders = 0
  for (const n of due) {
    const d = await deliver(n, {
      subject: `Look again: ${String(n.name)}`,
      html: `<b>Look again: ${esc(String(n.name))}</b>\n\nYou wrote:\n<i>${esc(String(n.body).slice(0, 1500))}</i>\n\nIs it still true? <a href="${process.env.NIHILITY_SITE_URL ?? ""}/dashboard/asset/${n.asset_id}">Open ${esc(String(n.name))}</a>`,
    })
    if (!d.ok) continue // retried tomorrow
    await sql`UPDATE notes SET reminded_on = ${today} WHERE profile_id = ${n.profile_id as string} AND asset_id = ${Number(n.asset_id)}`
    reminders += 1
  }
  return { reminders }
}

/** The digest: one message per linked chat listing its reasons, daily or on Mondays as each holder chose. */
export async function sendDigests() {
  if (!anyChannel()) return { digests: 0, digestFailed: 0 }
  const sql = db()
  const monday = new Date().getUTCDay() === 1
  const chats = await sql`SELECT p.id AS profile_id, c.chat_id, em.email, em.unsub_token FROM profiles p
    LEFT JOIN telegram_chats c ON c.profile_id = p.id
    LEFT JOIN email_subs em ON em.profile_id = p.id AND em.confirmed_at IS NOT NULL
    LEFT JOIN settings st ON st.profile_id = p.id
    WHERE (c.chat_id IS NOT NULL OR em.email IS NOT NULL)
      AND EXISTS (SELECT 1 FROM adoptions a WHERE a.profile_id = p.id)
      AND (coalesce(st.digest, 'daily') = 'daily' OR (st.digest = 'weekly' AND ${monday}))`
  let digests = 0
  let digestFailed = 0
  for (const c of chats as Row[]) {
    const rows = await sql`SELECT a.thesis_id, a.title, a.last_state, a.last_reason, a.last_end_at,
        (SELECT backer_count FROM snapshots s WHERE s.thesis_id = a.thesis_id ORDER BY day DESC LIMIT 1) AS today,
        (SELECT backer_count FROM snapshots s WHERE s.thesis_id = a.thesis_id ORDER BY day DESC OFFSET 1 LIMIT 1) AS before
      FROM adoptions a WHERE a.profile_id = ${c.profile_id as string} ORDER BY a.adopted_at`
    const lines = [`<b>Your reasons today</b>`, ``]
    for (const r of rows as Row[]) {
      const state =
        r.last_state === "ended"
          ? `${endLabel(r.last_reason as string)} as of ${formatDay(r.last_end_at as string)}`
          : r.today != null
            ? `live, ${r.today} backers${r.before != null && r.before !== r.today ? ` (${Number(r.today) - Number(r.before) > 0 ? "+" : ""}${Number(r.today) - Number(r.before)} since yesterday)` : ""}`
            : "live"
      lines.push(`• <a href="${reasonLink(Number(r.thesis_id))}">${esc(String(r.title))}</a>: ${esc(state)}`)
    }
    const d = await deliver(c, { subject: `Your reasons ${monday ? "this week" : "today"}`, html: lines.join("\n") })
    if (d.ok) digests += 1
    else digestFailed += 1
  }
  return { digests, digestFailed }
}
