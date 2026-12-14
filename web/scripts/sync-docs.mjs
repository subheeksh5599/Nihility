// Copies the repo's docs into web/content so the site can serve them at /docs/<slug>
// (the GitHub repo is private, so links there 404 for visitors). Runs before dev and build.
import { copyFileSync, existsSync, mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../../", import.meta.url))
const out = fileURLToPath(new URL("../content/", import.meta.url))
mkdirSync(out, { recursive: true })
const DOCS = {
  readme: "README.md",
  pitch: "docs/PITCH.md",
  design: "docs/DESIGN.md",
  evidence: "docs/EVIDENCE.md",
  backtest: "docs/BACKTEST.md",
  build: "docs/BUILD.md",
  checks: "experiments/README.md",
  license: "LICENSE",
}
let n = 0
for (const [slug, rel] of Object.entries(DOCS)) {
  const src = root + rel
  if (!existsSync(src)) {
    if (existsSync(`${out}${slug}.md`)) continue // a deploy without the repo root keeps the last copy
    throw new Error(`missing ${rel}`)
  }
  copyFileSync(src, `${out}${slug}.md`)
  n += 1
}
console.log(`sync-docs: ${n} files`)
