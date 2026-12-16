import { NextResponse } from "next/server"

import { db } from "@/lib/db"
import { whyFor } from "@/lib/lookup"
import { endLabel, formatDay, whyMessage, whyQuery } from "@/lib/rules"
import { sameSecret } from "@/lib/signature"
import { botUsername, esc, reasonLink, sendMessage, siteUrl, tg } from "@/lib/telegram"

export const dynamic = "force-dynamic"

interface Update {
  message?: { chat: { id: number; type: string }; from?: { username?: string }; text?: string }
  inline_query?: { id: string; query: string }
}

const HELP = [
  "<b>Nihility</b> tells you the day a reason you hold is proven wrong.",
  "",
  `Pick your reasons at ${siteUrl()}/dashboard, then press Connect Telegram on the Alerts page.`,
  "",
  `Check an account: paste a trader's X handle at ${siteUrl()}/dashboard/check to see which of their reasons were proven wrong, and what they kept holding anyway.`,
  "",
  "/why NVDA shows the top live reason to hold NVIDIA, and what would prove it wrong",
  "/status lists your reasons and where each stands",
  "/stop stops all messages",
].join("\n")

export async function POST(req: Request) {
  if (!sameSecret(req.headers.get("x-telegram-bot-api-secret-token"), process.env.TELEGRAM_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 })
  }
  const update = (await req.json().catch(() => ({}))) as Update
  if (update.inline_query) {
    await answerInline(update.inline_query).catch((err: Error) => console.error("telegram inline", err.message))
    return NextResponse.json({ ok: true })
  }
  const msg = update.message
  if (!msg?.text) return NextResponse.json({ ok: true })
  const chatId = msg.chat.id
  const text = msg.text.trim()

  // /why works in any chat the bot is in; everything else is about the person's own account, so private only
  const why = text.match(/^\/why(?:@(\w+))?(?:\s|$)/i)
  if (why) {
    // in a group, a command addressed to another bot is not ours to answer
    const addressee = why[1]?.toLowerCase()
    if (!addressee || addressee === (await botUsername())?.toLowerCase()) {
      await answerWhy(chatId, text).catch((err: Error) => console.error("telegram why", err.message))
    }
    return NextResponse.json({ ok: true })
  }
  if (msg.chat.type !== "private") return NextResponse.json({ ok: true })
  const sql = db()

  try {
    if (text.startsWith("/start")) {
      const code = text.split(/\s+/)[1] ?? ""
      if (!/^[A-Za-z0-9_-]{16}$/.test(code)) {
        await sendMessage(chatId, HELP)
        return NextResponse.json({ ok: true })
      }
      const link = await sql`DELETE FROM telegram_links WHERE code = ${code} AND created_at > now() - interval '1 hour' RETURNING profile_id`
      if (!link.length) {
        await sendMessage(chatId, "That link has expired or was already used. Press Connect Telegram on the Alerts page again.")
        return NextResponse.json({ ok: true })
      }
      const profileId = String(link[0].profile_id)
      await sql`DELETE FROM telegram_chats WHERE chat_id = ${chatId} AND profile_id <> ${profileId}`
      await sql`INSERT INTO telegram_chats (profile_id, chat_id, username) VALUES (${profileId}, ${chatId}, ${msg.from?.username ?? null})
        ON CONFLICT (profile_id) DO UPDATE SET chat_id = EXCLUDED.chat_id, username = EXCLUDED.username, linked_at = now()`
      const n = await sql`SELECT count(*)::int AS n FROM adoptions WHERE profile_id = ${profileId}`
      await sendMessage(
        chatId,
        `Connected. You will hear from me when one of your ${n[0].n} reason${n[0].n === 1 ? "" : "s"} ends or reads live again, at once. Everything else comes in one round-up at the hour you pick on the Alerts page, and only on days something changed.\n\n/status to see them now, /stop to stop.`
      )
    } else if (text.startsWith("/stop")) {
      await sql`DELETE FROM telegram_chats WHERE chat_id = ${chatId}`
      await sendMessage(chatId, "Stopped. Nothing more will be sent. Connect again from the Alerts page at any time.")
    } else if (text.startsWith("/status")) {
      const rows = await sql`SELECT a.thesis_id, a.title, a.last_state, a.last_reason, a.last_end_at FROM adoptions a
        JOIN telegram_chats c ON c.profile_id = a.profile_id WHERE c.chat_id = ${chatId} ORDER BY a.adopted_at`
      if (!rows.length) {
        await sendMessage(chatId, "No reasons picked yet, or this chat is not connected. " + HELP)
      } else {
        const lines = rows.map(
          (r) =>
            `• <a href="${reasonLink(Number(r.thesis_id))}">${esc(String(r.title))}</a>: ${
              r.last_state === "ended" ? esc(`${endLabel(r.last_reason as string)} as of ${formatDay(r.last_end_at as string)}`) : "live"
            }`
        )
        await sendMessage(chatId, ["<b>Your reasons</b>", "", ...lines].join("\n"))
      }
    } else if (!text.startsWith("/") && whyQuery(text)) {
      // a bare ticker in a private chat reads as /why
      await answerWhy(chatId, text)
    } else {
      await sendMessage(chatId, HELP)
    }
  } catch (err) {
    console.error("telegram webhook", (err as Error).message)
  }
  return NextResponse.json({ ok: true })
}

async function answerWhy(chatId: number, text: string) {
  const ticker = whyQuery(text)
  if (!ticker) {
    await sendMessage(chatId, "Send a ticker after /why, for example /why NVDA or /why BTC.")
    return
  }
  const w = await whyFor(ticker)
  await sendMessage(chatId, w ? whyMessage(w) : `Centaur does not list ${esc(ticker)}. Try the ticker the asset trades under.`)
}

/** `@bot NVDA` in any chat: one result that posts the same answer as /why. */
async function answerInline(q: { id: string; query: string }) {
  const ticker = whyQuery(q.query)
  const w = ticker ? await whyFor(ticker) : null
  const results = w
    ? [
        {
          type: "article",
          id: ticker,
          title: `${w.asset.name}: ${w.thesis ? w.thesis.title : "no live reason today"}`,
          description: w.thesis ? `Proven wrong if: ${w.thesis.wrongIf}` : "Traders with money in give no live reason today.",
          input_message_content: { message_text: whyMessage(w), parse_mode: "HTML", link_preview_options: { is_disabled: true } },
        },
      ]
    : []
  await tg("answerInlineQuery", { inline_query_id: q.id, results, cache_time: 900 })
}
