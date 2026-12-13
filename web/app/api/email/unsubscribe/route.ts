import { NextResponse } from "next/server"

import { unsubscribe } from "@/lib/store"

export const dynamic = "force-dynamic"

/**
 * One-click unsubscribe (RFC 8058): mail apps POST here with `List-Unsubscribe=One-Click`.
 * The footer link opens /email/unsubscribe, whose button posts here as a form and is redirected back.
 */
export async function POST(req: Request) {
  const url = new URL(req.url)
  const u = url.searchParams.get("u") ?? ""
  const ok = u.length >= 20 && u.length <= 64 ? await unsubscribe(u).catch(() => false) : false
  const isForm = (req.headers.get("content-type") ?? "").includes("application/x-www-form-urlencoded") && !(await req.clone().text()).includes("List-Unsubscribe=One-Click")
  if (isForm) return NextResponse.redirect(new URL(`/email/unsubscribe?done=${ok ? 1 : 0}`, url.origin), 303)
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 })
}
