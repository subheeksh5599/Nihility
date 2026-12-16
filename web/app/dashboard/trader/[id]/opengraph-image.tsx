import { readFileSync } from "node:fs"
import path from "node:path"
import { ImageResponse } from "next/og"

import { traderStats } from "@/lib/centaur/client"
import { traderReasons } from "@/lib/reads"
import { endLabel, formatDay } from "@/lib/rules"

export const alt = "A trader's reasons: how many are live, how many were proven wrong, and what they still hold"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const font = (f: string) => readFileSync(path.join(process.cwd(), "og", f))

// Colours mirror the dashboard tokens (app/dashboard.css); ImageResponse cannot read CSS variables.
const C = { ink: "#0d0e10", muted: "#5d5f66", page: "#f6f6f7", line: "#e4e4e8", signal: "#1e468c", long: "#1d6b46", short: "#a3352a", shortSoft: "#f7e9e7" }

function clip(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  const [stats, r] = await Promise.all([traderStats([id]).then((x) => x[0]), traderReasons(id)])
  const who = stats?.source?.handle ? `@${stats.source.handle}` : (stats?.source?.displayName ?? `Trader ${id}`)
  const held = r.ended.find((e) => e.endReason === "invalidated" && e.side !== "both" && e.holding === e.side)
  const top = held ?? r.ended[0] ?? null
  const cells: [string, number, string][] = [
    ["Live reasons", r.live.length, C.ink],
    ["Proven wrong", r.provenWrong, C.ink],
    ["Still holding after", r.stillHolding, r.stillHolding ? C.short : C.ink],
  ]

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#ffffff", padding: "56px 64px", fontFamily: "Geist", color: C.ink }}>
        <div style={{ display: "flex", fontSize: 26, color: C.muted }}>Their reasons, checked</div>
        <div style={{ display: "flex", marginTop: 10, fontSize: 64, fontWeight: 500, letterSpacing: -1.5 }}>{clip(who, 28)}</div>
        <div style={{ display: "flex", gap: 20, marginTop: 36 }}>
          {cells.map(([label, n, color]) => (
            <div key={label} style={{ display: "flex", flexDirection: "column", flex: 1, padding: "20px 24px", borderRadius: 14, border: `2px solid ${C.line}` }}>
              <span style={{ display: "flex", fontSize: 72, fontWeight: 500, color, letterSpacing: -2 }}>{n}</span>
              <span style={{ display: "flex", fontSize: 24, color: C.muted }}>{label}</span>
            </div>
          ))}
        </div>
        {top ? (
          <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", borderTop: `2px dashed ${C.signal}`, paddingTop: 20 }}>
            <span style={{ display: "flex", fontSize: 22, color: top.endReason === "invalidated" ? C.short : C.signal, fontWeight: 500 }}>
              {`${endLabel(top.endReason)} ${formatDay(top.endAt)}${held ? ", still holding" : ""}`}
            </span>
            <span style={{ display: "flex", fontSize: 30, lineHeight: 1.25, marginTop: 6 }}>{clip(top.title, 95)}</span>
          </div>
        ) : (
          <div style={{ display: "flex", marginTop: "auto", fontSize: 28, color: C.muted }}>No reason of theirs ended in the last 30 days.</div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 26, fontSize: 22, color: C.muted }}>
          <span style={{ display: "flex" }}>From Centaur's record, at least these</span>
          <span style={{ display: "flex", fontWeight: 500, color: C.ink }}>Nihility</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Geist", data: font("Geist-Regular.ttf"), weight: 400, style: "normal" },
        { name: "Geist", data: font("Geist-Medium.ttf"), weight: 500, style: "normal" },
      ],
    }
  )
}
