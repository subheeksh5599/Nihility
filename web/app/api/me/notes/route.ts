import { NextResponse } from "next/server"

import { fail, fromError, intParam, readJson, requireProfile } from "@/lib/http"
import { profileView, saveNote } from "@/lib/store"

/** Your own reason for a holding, in your words, with an optional date to look at it again. Empty body deletes it. */
export async function PUT(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const b = await readJson<{ assetId?: unknown; body?: unknown; reviewOn?: unknown }>(req)
    if (b instanceof NextResponse) return b
    const assetId = intParam(String(b.assetId ?? ""))
    if (assetId === null) return fail(422, "BAD_ID", "assetId must be a number")
    if (typeof b.body !== "string" || b.body.length > 2000) return fail(422, "BAD_BODY", "Up to 2,000 characters")
    const reviewOn = b.reviewOn == null || b.reviewOn === "" ? null : String(b.reviewOn)
    if (reviewOn && (!/^\d{4}-\d{2}-\d{2}$/.test(reviewOn) || reviewOn < new Date().toISOString().slice(0, 10))) return fail(422, "BAD_DATE", "Pick a review date from today on")
    const current = await profileView(id)
    if (!current.holdings.some((h) => h.assetId === assetId)) return fail(422, "NOT_HELD", "Add the holding first")
    await saveNote(id, assetId, b.body, reviewOn)
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}
