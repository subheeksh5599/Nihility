import { NextResponse } from "next/server"

import { traderStats } from "@/lib/centaur/client"
import { fail, fromError, intParam, readJson, requireProfile } from "@/lib/http"
import { follow, profileView, unfollow } from "@/lib/store"

const MAX_FOLLOWS = 20

export async function POST(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const b = await readJson<{ traderId?: unknown }>(req)
    if (b instanceof NextResponse) return b
    const traderId = intParam(String(b.traderId ?? ""))
    if (traderId === null) return fail(422, "BAD_ID", "traderId must be a number")
    const current = await profileView(id)
    if (current.follows.length >= MAX_FOLLOWS) return fail(422, "TOO_MANY", `Up to ${MAX_FOLLOWS} traders`)
    const s = (await traderStats([traderId]))[0]
    if (!s) return fail(404, "NOT_FOUND", "No trader with that id")
    await follow(id, traderId, s.source?.displayName ?? `Trader ${traderId}`)
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}

export async function DELETE(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const traderId = intParam(new URL(req.url).searchParams.get("traderId"))
    if (traderId === null) return fail(422, "BAD_ID", "traderId must be a number")
    await unfollow(id, traderId)
    return NextResponse.json(await profileView(id))
  } catch (err) {
    return fromError(err)
  }
}
