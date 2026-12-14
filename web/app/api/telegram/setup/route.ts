import { NextResponse } from "next/server"

import { fail } from "@/lib/http"
import { sameSecret } from "@/lib/signature"
import { siteUrl, tg } from "@/lib/telegram"

export const dynamic = "force-dynamic"

/** One-time: point the bot at this deployment. Guarded by CRON_SECRET. */
export async function POST(req: Request) {
  if (!sameSecret(req.headers.get("authorization")?.replace(/^Bearer /, ""), process.env.CRON_SECRET)) return fail(401, "UNAUTHORIZED", "Bad bearer")
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET
  if (!secret) return fail(503, "NO_SECRET", "TELEGRAM_WEBHOOK_SECRET is not set")
  try {
    const url = `${siteUrl()}/api/telegram/webhook`
    await tg("setWebhook", { url, secret_token: secret, allowed_updates: ["message", "inline_query"], drop_pending_updates: true })
    await tg("setMyCommands", {
      commands: [
        { command: "why", description: "The top live reason to hold a ticker, e.g. /why NVDA" },
        { command: "status", description: "Your reasons and where each stands" },
        { command: "stop", description: "Stop all messages" },
      ],
    })
    const me = await tg<{ username: string }>("getMe", {})
    return NextResponse.json({ ok: true, webhook: url, bot: me.username })
  } catch (err) {
    return fail(502, "TELEGRAM", (err as Error).message)
  }
}
