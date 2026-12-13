// Deletes every profile except the ones named (by id prefix). Child rows go with them (ON DELETE CASCADE).
// Usage: node --env-file=.env.local scripts/prune-profiles.mjs <keep-prefix> [...] [--apply]
import { neon } from "@neondatabase/serverless"

const sql = neon(process.env.DATABASE_URL)
const args = process.argv.slice(2)
const apply = args.includes("--apply")
const keep = args.filter((a) => a !== "--apply")
if (!keep.length) throw new Error("name at least one profile to keep")
const all = await sql`SELECT id FROM profiles`
const kept = all.filter((p) => keep.some((k) => p.id.startsWith(k)))
if (kept.length !== keep.length) throw new Error(`keep list matched ${kept.length} of ${keep.length}`)
const gone = all.filter((p) => !kept.includes(p)).map((p) => p.id)
console.log(`keep ${kept.map((p) => p.id.slice(0, 8)).join(",")}; delete ${gone.length}${apply ? "" : " (dry run)"}`)
if (apply && gone.length) {
  const d = await sql`DELETE FROM profiles WHERE id = ANY(${gone}) RETURNING id`
  const cursors = await sql`DELETE FROM trader_cursor WHERE trader_id NOT IN (SELECT trader_id FROM follows) RETURNING trader_id`
  const tests = await sql`DELETE FROM notifications WHERE event_id LIKE 'test:%' OR event_id LIKE 'etest:%' OR event_id LIKE 'proof-%' RETURNING event_id`
  console.log(`deleted ${d.length} profiles, ${cursors.length} unused trader cursors, ${tests.length} test-send records`)
}
