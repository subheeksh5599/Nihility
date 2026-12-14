/**
 * Turn data/warning-backtest.json into docs/BACKTEST.md, so the published page is generated from
 * the data and cannot drift from it.
 *
 *   node scripts/backtest-report.ts
 */
import { readFileSync, writeFileSync } from "node:fs"

import type { GroupSummary, Outcome } from "../lib/backtest.ts"

interface Result {
  generatedAt: string
  method: string
  caveats: string[]
  summary: GroupSummary[]
  reconstruction: { compared: number; exact: number; offByOne: number; worst: number }
  outcomes: (Outcome & { title: string; asset: string; side: string; firstWarning: string | null; endedAt: string | null })[]
  centaurCalls: number
}

const r = JSON.parse(readFileSync(new URL("../data/warning-backtest.json", import.meta.url), "utf8")) as Result
const day = (iso: string | null) => (iso ? iso.slice(0, 10) : "")
const cell = (s: string) => s.replace(/\|/g, "\\|")
const by = (g: string) => r.summary.find((s) => s.group === g)
const wrong = by("proven wrong")
const played = by("played out or hit target")
const live = by("live")
const assets = new Set(r.outcomes.map((o) => o.asset)).size
const pct = (s: GroupSummary | undefined) => (s && s.rate !== null ? `${s.rate}%` : "n/a")

const lines = [
  "# Backtest: does \"backers leaving\" come before an end?",
  "",
  `Run on ${day(r.generatedAt)} over ${r.outcomes.length} reasons on ${assets} assets, with ${r.centaurCalls} reads of Centaur's API.`,
  "The script and its raw output are in the repo: `web/scripts/backtest-warning.ts` and `web/data/warning-backtest.json`.",
  "",
  "## Result",
  "",
  "| Reasons | In the window | Could fire (2 or more backers on its side) | Fired | Rate | Median days from first alert to the end |",
  "|---|---|---|---|---|---|",
  ...r.summary.map((s) => `| ${s.group} | ${s.reasons} | ${s.eligible} | ${s.fired} | ${s.rate === null ? "n/a" : `${s.rate}%`} | ${s.medianLeadDays ?? "n/a"} |`),
  "",
]
if (wrong && played && wrong.rate !== null && played.rate !== null) {
  lines.push(
    wrong.rate < played.rate
      ? `**It does not predict failure.** The alert came before ${wrong.fired} of ${wrong.eligible} reasons that were proven wrong (${pct(wrong)}), against ${played.fired} of ${played.eligible} that played out or hit their target (${pct(played)}) and ${pct(live)} of live reasons over the last 30 days. Traders leave a reason more often when it works and they take profit than when it breaks. So Nihility calls the alert **backers leaving** and says only that: traders closed or flipped. It never says the reason is failing.`
      : `The alert came before ${wrong.fired} of ${wrong.eligible} reasons that were proven wrong (${pct(wrong)}), against ${played.fired} of ${played.eligible} that played out or hit their target (${pct(played)}) and ${pct(live)} of live reasons over the last 30 days.`,
    ""
  )
}
lines.push(
  "The samples are small: only reasons where at least two backers held a position can fire at all, and most reasons are voiced by traders without a position on that asset.",
  "",
  "## The rebuild is checked",
  "",
  `For each of the ${r.reconstruction.compared} live reasons, the number of backers on its side was rebuilt from trade events for the moment of the run and compared with the number Centaur's own thesis read reports. ${r.reconstruction.exact} matched exactly; the largest difference was ${r.reconstruction.worst}.`,
  "",
  "## Method",
  "",
  r.method,
  "",
  "## Limits",
  "",
  ...r.caveats.map((c) => `- ${c}`),
  "",
  "## Every time it fired",
  "",
  "| Reason | Asset | Side | Outcome | First alert | Ended |",
  "|---|---|---|---|---|---|",
  ...r.outcomes.filter((o) => o.fired).map((o) => `| [${cell(o.title)}](https://nihility-app.vercel.app/dashboard/reason/${o.thesisId}) | ${o.asset} | ${o.side} | ${o.group} | ${day(o.firstWarning)} | ${day(o.endedAt) || "still live"} |`),
  "",
  "## Run it again",
  "",
  "```bash",
  "cd web",
  "node --env-file=.env.local scripts/backtest-warning.ts   # about four minutes, about 2,800 reads",
  "node scripts/backtest-report.ts                          # rewrites this page from the JSON",
  "```",
  ""
)
writeFileSync(new URL("../../docs/BACKTEST.md", import.meta.url), lines.join("\n"))
console.log(`docs/BACKTEST.md: ${lines.length} lines`)
