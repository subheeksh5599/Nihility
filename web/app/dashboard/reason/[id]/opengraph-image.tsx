import { readFileSync } from "node:fs"
import path from "node:path"
import { ImageResponse } from "next/og"

import { getAsset, thesisDetail } from "@/lib/centaur/client"
import { endLabel, formatDay, horizonLabel, SIDE_LABEL } from "@/lib/rules"
import type { Side } from "@/lib/centaur/types"

export const alt = "A reason traders give for a position, with the condition that would prove it wrong"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const font = (f: string) => readFileSync(path.join(process.cwd(), "og", f))

// Colours mirror the dashboard tokens (app/dashboard.css); ImageResponse cannot read CSS variables.
const C = { ink: "#0d0e10", muted: "#5d5f66", page: "#f6f6f7", line: "#e4e4e8", signal: "#1e468c", long: "#1d6b46", longSoft: "#e6f2ec", short: "#a3352a", shortSoft: "#f7e9e7" }

function clip(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const t = (await thesisDetail(Number(id), 1)).thesis
  const asset = t.assetId ? await getAsset(t.assetId).catch(() => null) : null
  const sideTone = t.side === "long" ? [C.longSoft, C.long] : t.side === "short" ? [C.shortSoft, C.short] : [C.page, C.muted]
  const state = t.end ? `${endLabel(t.end.reason)} as of ${formatDay(t.end.at)}` : `Live, ${t.backerCount} traders back it`

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#ffffff", padding: "56px 64px", fontFamily: "Geist", color: C.ink }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, color: C.muted }}>
          <span style={{ display: "flex", padding: "6px 14px", borderRadius: 8, background: sideTone[0], color: sideTone[1], fontWeight: 500 }}>{SIDE_LABEL[t.side as Side] ?? t.side}</span>
          <span style={{ display: "flex" }}>{asset ? asset.name : ""}</span>
          <span style={{ display: "flex" }}>{t.kind === "standard" ? horizonLabel(t.horizon) : ""}</span>
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 54, lineHeight: 1.12, fontWeight: 500, letterSpacing: -1 }}>{clip(t.title, 110)}</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", borderTop: `2px dashed ${C.signal}`, paddingTop: 22 }}>
          <span style={{ display: "flex", fontSize: 22, color: C.signal, fontWeight: 500 }}>Proven wrong if</span>
          <span style={{ display: "flex", fontSize: 28, lineHeight: 1.3, marginTop: 6 }}>{clip(t.wrongIf, 150)}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 30, fontSize: 24, color: C.muted }}>
          <span style={{ display: "flex", color: t.end?.reason === "invalidated" ? C.short : C.ink, fontWeight: 500 }}>{state}</span>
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
