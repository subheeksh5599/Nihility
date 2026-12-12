// Applies db/schema.sql to DATABASE_URL. Run: node --env-file=.env.local scripts/migrate.mjs
import { readFileSync } from "node:fs"
import { neon } from "@neondatabase/serverless"

const url = process.env.DATABASE_URL
if (!url) {
  console.error("DATABASE_URL is not set")
  process.exit(1)
}
const sql = neon(url)
const text = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8")
const statements = text
  .split(/;\s*\n/)
  .map((s) => s.replace(/--.*$/gm, "").trim())
  .filter(Boolean)
for (const s of statements) await sql.query(s)
const tables = await sql.query("select table_name from information_schema.tables where table_schema = 'public' order by 1")
console.log(`applied ${statements.length} statements; tables: ${tables.map((t) => t.table_name).join(", ")}`)
