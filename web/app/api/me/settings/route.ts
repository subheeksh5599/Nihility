import { NextResponse } from "next/server"

import { fail, fromError, readJson, requireProfile } from "@/lib/http"
import { profileView, saveSettings } from "@/lib/store"

export async function PUT(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const b = await readJson<{ digest?: unknown; earlyWarnings?: unknown; followMoves?: unknown }>(req)
    if (b instanceof NextResponse) return b
    if (!["daily", "weekly", "off"].includes(String(b.digest))) return fail(422, "BAD_DIGEST", "digest is daily, weekly or off")
    if (typeof b.earlyWarnings !== "boolean" || typeof b.followMoves !== "boolean") return fail(422, "BAD_FLAGS", "earlyWarnings and followMoves are true or false")
    await saveSettings(id, { digest: String(b.digest), earlyWarnings: b.earlyWarnings, followMoves: b.followMoves })
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}
