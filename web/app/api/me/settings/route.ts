import { NextResponse } from "next/server"

import { fail, fromError, readJson, requireProfile } from "@/lib/http"
import { validTz } from "@/lib/rules"
import { profileView, saveSettings } from "@/lib/store"

/**
 * When a holder hears from Nihility: the round-up mode, the hour in their own time zone, and the two
 * optional kinds of news. Ends and reopens are not here: they always go out at once.
 */
export async function PUT(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const b = await readJson<{ digest?: unknown; earlyWarnings?: unknown; followMoves?: unknown; hour?: unknown; tz?: unknown }>(req)
    if (b instanceof NextResponse) return b
    if (!["changes", "weekly", "off"].includes(String(b.digest))) return fail(422, "BAD_DIGEST", "digest is changes, weekly or off")
    if (typeof b.earlyWarnings !== "boolean" || typeof b.followMoves !== "boolean") return fail(422, "BAD_FLAGS", "earlyWarnings and followMoves are true or false")
    if (typeof b.hour !== "number" || !Number.isInteger(b.hour) || b.hour < 0 || b.hour > 23) return fail(422, "BAD_HOUR", "hour is a whole number from 0 to 23")
    const tz = validTz(b.tz)
    if (!tz) return fail(422, "BAD_TZ", "tz is a time zone name such as Asia/Kolkata")
    await saveSettings(id, { digest: String(b.digest), earlyWarnings: b.earlyWarnings, followMoves: b.followMoves, hour: b.hour, tz })
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}
