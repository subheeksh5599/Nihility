import { NextResponse } from "next/server"

import { fromError } from "@/lib/http"
import { recordRows } from "@/lib/store"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    return NextResponse.json(await recordRows(), { headers: { "cache-control": "public, s-maxage=60" } })
  } catch (err) {
    return fromError(err)
  }
}
