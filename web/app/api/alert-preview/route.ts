import { NextResponse } from "next/server"

import { messageFor } from "@/lib/alerts"
import { fromError } from "@/lib/http"
import { recordRows } from "@/lib/store"

export const dynamic = "force-dynamic"

/**
 * The newest real end that reached us, written exactly as the bot writes it to a holder (the same
 * messageFor). Shown to someone who holds no reason yet, so they see what they would get.
 */
export async function GET() {
  if (!process.env.DATABASE_URL) return NextResponse.json({ preview: null })
  try {
    const e = (await recordRows(20)).find((r) => r.kind === "ended" && r.thesisId != null && r.title)
    if (!e) return NextResponse.json({ preview: null })
    const message = messageFor(
      { id: e.id, source: e.source, kind: "ended", thesisId: e.thesisId!, assetId: e.assetId, title: e.title!, side: e.side ?? "", horizon: null, endReason: e.endReason, endAt: e.endAt, backerCount: e.backerCount },
      null
    )
    return NextResponse.json({ preview: { message, receivedAt: e.receivedAt, thesisId: e.thesisId } }, { headers: { "cache-control": "public, s-maxage=300" } })
  } catch (err) {
    return fromError(err)
  }
}
