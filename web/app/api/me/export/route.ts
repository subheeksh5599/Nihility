import { NextResponse } from "next/server"

import { fromError, requireProfile } from "@/lib/http"
import { deleteProfile, exportData } from "@/lib/store"

export async function GET(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    return new NextResponse(JSON.stringify(await exportData(id), null, 2), {
      headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="nihility-export.json"', "cache-control": "no-store" },
    })
  } catch (err) {
    return fromError(err)
  }
}

/** Deletes everything stored under this key: holdings, reasons, notes, follows, Telegram link. */
export async function DELETE(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    await deleteProfile(id)
    return NextResponse.json({ deleted: true })
  } catch (err) {
    return fromError(err)
  }
}
