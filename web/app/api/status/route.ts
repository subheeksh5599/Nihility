import { NextResponse } from "next/server"

import { fromError } from "@/lib/http"
import { statusView } from "@/lib/store"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    return NextResponse.json(await statusView(), { headers: { "cache-control": "no-store" } })
  } catch (err) {
    return fromError(err)
  }
}
