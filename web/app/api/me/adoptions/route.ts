import { NextResponse } from "next/server"

import { thesisDetail } from "@/lib/centaur/client"
import { fail, fromError, intParam, readJson, requireProfile } from "@/lib/http"
import { adopt, profileView, unadopt } from "@/lib/store"

const MAX_ADOPTIONS = 60

/** "This is why I hold": the reason's text and state are read from Centaur, not taken from the request. */
export async function POST(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const body = await readJson<{ thesisId?: unknown }>(req)
    if (body instanceof NextResponse) return body
    const thesisId = intParam(String(body.thesisId ?? ""))
    if (thesisId === null) return fail(422, "BAD_ID", "thesisId must be a number")
    const current = await profileView(id)
    if (current.adoptions.length >= MAX_ADOPTIONS) return fail(422, "TOO_MANY", `Up to ${MAX_ADOPTIONS} reasons`)
    const t = (await thesisDetail(thesisId, 1)).thesis
    if (!t.assetId) return fail(404, "NOT_FOUND", "That reason has no asset")
    if (!current.holdings.some((h) => h.assetId === t.assetId)) return fail(422, "NOT_HELD", "Add the holding first, then pick its reason")
    await adopt(id, { thesisId, assetId: t.assetId, title: t.title, side: t.side, horizon: t.horizon, ended: Boolean(t.end), endReason: t.end?.reason ?? null, endAt: t.end?.at ?? null })
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}

export async function DELETE(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const thesisId = intParam(new URL(req.url).searchParams.get("thesisId"))
    if (thesisId === null) return fail(422, "BAD_ID", "thesisId must be a number")
    await unadopt(id, thesisId)
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}
