// Lists profiles with their contents, to separate the owner's real profile from test leftovers.
// Usage: node --env-file=.env.local scripts/profiles-audit.mjs
import { neon } from "@neondatabase/serverless"

const sql = neon(process.env.DATABASE_URL)
const rows = await sql`
  SELECT p.id, p.created_at,
    (SELECT string_agg(symbol, ',' ORDER BY added_at) FROM holdings h WHERE h.profile_id = p.id) AS holdings,
    (SELECT count(*)::int FROM adoptions a WHERE a.profile_id = p.id) AS adoptions,
    (SELECT count(*)::int FROM notes n WHERE n.profile_id = p.id) AS notes,
    (SELECT count(*)::int FROM follows f WHERE f.profile_id = p.id) AS follows,
    (SELECT count(*)::int FROM telegram_chats c WHERE c.profile_id = p.id) AS chats,
    (SELECT count(*)::int FROM settings s WHERE s.profile_id = p.id) AS settings
  FROM profiles p ORDER BY p.created_at`
const empty = rows.filter((r) => !r.holdings && !r.adoptions && !r.notes && !r.follows && !r.chats && !r.settings)
console.log("profiles:", rows.length, "empty:", empty.length)
for (const r of rows.filter((r) => !empty.includes(r)))
  console.log(r.id.slice(0, 8), r.created_at.toISOString().slice(0, 16), `h=${r.holdings ?? "-"} a=${r.adoptions} n=${r.notes} f=${r.follows} tg=${r.chats} s=${r.settings}`)
