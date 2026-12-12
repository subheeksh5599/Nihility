import { NextResponse } from "next/server"

import { newKey } from "@/lib/db"
import { fromError, requireProfile } from "@/lib/http"
import { ensureProfile, profileView } from "@/lib/store"

const noStore = { "cache-control": "no-store" }

/** Your holdings, adopted reasons and Telegram link. */
export async function GET(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    return NextResponse.json(await profileView(id), { headers: noStore })
  } catch (err) {
    return fromError(err)
  }
}

/** A new key for a first visit. The browser keeps it; the server keeps only its hash. */
export async function POST() {
  try {
    const key = newKey()
    await ensureProfile(key)
    return NextResponse.json({ key }, { status: 201, headers: noStore })
  } catch (err) {
    return fromError(err)
  }
}
