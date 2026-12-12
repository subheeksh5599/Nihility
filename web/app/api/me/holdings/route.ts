import { NextResponse } from "next/server"

import { getAsset } from "@/lib/centaur/client"
import { fail, fromError, intParam, readJson, requireProfile } from "@/lib/http"
import { addHolding, profileView, removeHolding } from "@/lib/store"

const MAX_HOLDINGS = 30

export async function POST(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const body = await readJson<{ assetId?: unknown }>(req)
    if (body instanceof NextResponse) return body
    const assetId = intParam(String(body.assetId ?? ""))
    if (assetId === null) return fail(422, "BAD_ID", "assetId must be a number")
    const current = await profileView(id)
    if (current.holdings.length >= MAX_HOLDINGS) return fail(422, "TOO_MANY", `Up to ${MAX_HOLDINGS} holdings`)
    // names come from Centaur, never from the request
    const asset = await getAsset(assetId)
    if (!asset) return fail(404, "NOT_FOUND", "No asset with that id")
    await addHolding(id, { assetId, symbol: asset.symbol, name: asset.name, logoUrl: asset.logoUrl })
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}

export async function DELETE(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const assetId = intParam(new URL(req.url).searchParams.get("assetId"))
    if (assetId === null) return fail(422, "BAD_ID", "assetId must be a number")
    await removeHolding(id, assetId)
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}
