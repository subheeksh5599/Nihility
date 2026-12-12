import "server-only"

import { thesisDetail } from "./centaur/client"
import { db } from "./db"
import { endLabel, formatDay, horizonLabel, shouldAlert, statusChange } from "./rules"
import { botToken, esc, reasonLink, sendMessage } from "./telegram"

type Row = Record<string, unknown>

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
  const rows = await sql`SELECT a.profile_id, a.horizon, c.chat_id FROM adoptions a
    JOIN telegram_chats c ON c.profile_id = a.profile_id
    LEFT JOIN notifications n ON n.event_id = ${e.id} AND n.profile_id = a.profile_id
    WHERE a.thesis_id = ${e.thesisId} AND a.last_state = ${prevState} AND n.event_id IS NULL`
  let sent = 0
  let failed = 0
  let skipped = 0
  for (const r of rows as Row[]) {
    if (e.kind === "ended" && !shouldAlert(r.horizon as string | null, e.horizon)) {
      skipped += 1
      continue
    }
    if (!botToken()) {
      await sql`INSERT INTO notifications (event_id, profile_id, ok, error) VALUES (${e.id}, ${r.profile_id as string}, false, 'bot token not set') ON CONFLICT DO NOTHING`
      failed += 1
      continue
    }
    try {
      await sendMessage(String(r.chat_id), messageFor(e, r.horizon as string | null))
      await sql`INSERT INTO notifications (event_id, profile_id, ok) VALUES (${e.id}, ${r.profile_id as string}, true) ON CONFLICT DO NOTHING`
      sent += 1
    } catch (err) {
      await sql`INSERT INTO notifications (event_id, profile_id, ok, error) VALUES (${e.id}, ${r.profile_id as string}, false, ${(err as Error).message.slice(0, 300)}) ON CONFLICT DO NOTHING`
      failed += 1
    }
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
  const summary = { checked: 0, ended: 0, reopened: 0, sent: 0, failed: 0, errors: 0 }
  for (const row of theses as Row[]) {
    const thesisId = Number(row.thesis_id)
    try {
      const d = await thesisDetail(thesisId, 1, 0)
      const t = d.thesis
      summary.checked += 1
      const ended = Boolean(t.end)
      await sql`INSERT INTO snapshots (thesis_id, day, state, status, importance, backer_count) VALUES (${thesisId}, ${day}, ${ended ? "ended" : "live"}, ${t.status}, ${t.importance}, ${t.backerCount})
        ON CONFLICT (thesis_id, day) DO UPDATE SET state = EXCLUDED.state, status = EXCLUDED.status, importance = EXCLUDED.importance, backer_count = EXCLUDED.backer_count`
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

/** The daily digest: one message per linked chat listing its reasons. Sent only when there is something to list. */
export async function sendDigests() {
  if (!botToken()) return { digests: 0, digestFailed: 0 }
  const sql = db()
  const chats = await sql`SELECT c.profile_id, c.chat_id FROM telegram_chats c WHERE EXISTS (SELECT 1 FROM adoptions a WHERE a.profile_id = c.profile_id)`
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
    try {
      await sendMessage(String(c.chat_id), lines.join("\n"))
      digests += 1
    } catch {
      digestFailed += 1
    }
  }
  return { digests, digestFailed }
}
