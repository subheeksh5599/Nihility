// Live Telegram proof against the one linked chat: a test message, then a real signed `thesis.ended`
// webhook for the reason that chat's owner follows, then everything put back as it was.
// Usage: node --env-file=.env.local scripts/tg-proof.mjs <step>   step = info | test | end | restore
import { createHmac } from "node:crypto"
import { readFileSync } from "node:fs"
import { neon } from "@neondatabase/serverless"

const sql = neon(process.env.DATABASE_URL)
const SITE = "https://nihility-app.vercel.app"
const secrets = Object.fromEntries(
  readFileSync(`${process.env.HOME}/.config/nihility/secrets.env`, "utf8")
    .split("\n")
    .filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")])
)
const token = process.env.TELEGRAM_BOT_TOKEN || secrets.TELEGRAM_BOT_TOKEN
const whsec = secrets.CENTAUR_WEBHOOK_SECRET
const step = process.argv[2]
const [chat] = await sql`SELECT c.profile_id, c.chat_id, c.username FROM telegram_chats c ORDER BY linked_at DESC LIMIT 1`
if (!chat) throw new Error("no linked chat")
const adopted = await sql`SELECT thesis_id, asset_id, title, side, last_state, last_reason, last_end_at FROM adoptions WHERE profile_id = ${chat.profile_id}`

if (step === "info") console.log({ user: chat.username, adopted })

if (step === "test") {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chat.chat_id, parse_mode: "HTML", text: `<b>Test from Nihility</b>\n\nDelivery works. You follow ${adopted.length} reason${adopted.length === 1 ? "" : "s"}. Next: a practice end alert for one of them, through the same path a real end takes.` }),
  })
  console.log("telegram:", res.status, (await res.json()).ok)
}

if (step === "end") {
  const a = adopted[0]
  const body = JSON.stringify({
    id: `proof-${Date.now()}`,
    type: "thesis.ended",
    data: { id: a.thesis_id, assetId: a.asset_id, side: a.side, title: a.title, backerCount: 42, end: { at: new Date().toISOString(), reason: "invalidated" } },
  })
  const t = Math.floor(Date.now() / 1000)
  const sig = createHmac("sha256", whsec).update(`${t}.${body}`).digest("hex")
  const res = await fetch(`${SITE}/api/centaur/webhook`, { method: "POST", headers: { "content-type": "application/json", "centaur-signature": `t=${t},v1=${sig}` }, body })
  console.log("webhook:", res.status, await res.text())
  await new Promise((r) => setTimeout(r, 6000))
  console.log("notifications:", await sql`SELECT event_id, ok, error FROM notifications WHERE profile_id = ${chat.profile_id} ORDER BY sent_at DESC LIMIT 3`)
}

if (step === "restore") {
  // the practice end is not real: put every adopter of these reasons back to live and drop the practice event
  for (const a of adopted) await sql`UPDATE adoptions SET last_state = 'live', last_reason = NULL, last_end_at = NULL WHERE thesis_id = ${a.thesis_id}`
  const ev = await sql`DELETE FROM events WHERE id LIKE 'proof-%' RETURNING id`
  console.log("restored", adopted.map((a) => a.thesis_id), "removed events", ev.map((e) => e.id))
}
