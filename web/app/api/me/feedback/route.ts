import { NextResponse } from "next/server"

import { FEEDBACK_CATEGORIES, sendFeedback, type Feedback, type FeedbackCategory } from "@/lib/centaur/client"
import { fail, fromError, readJson, requireProfile } from "@/lib/http"
import { claimFeedback, profileView, releaseFeedback } from "@/lib/store"

const positiveInt = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 && v <= 2_147_483_647 ? v : null)

/**
 * Pass a holder's rating to Centaur: up or down on a reason, or a reason missing on an asset they hold.
 * One per holder, target and day. Body: { thesisId | assetId, rating, category? }.
 */
export async function POST(req: Request) {
  try {
    const id = await requireProfile(req)
    if (id instanceof NextResponse) return id
    const body = await readJson<{ thesisId?: unknown; assetId?: unknown; rating?: unknown; category?: unknown }>(req)
    if (body instanceof NextResponse) return body

    const thesisId = body.thesisId === undefined ? undefined : positiveInt(body.thesisId)
    const assetId = body.assetId === undefined ? undefined : positiveInt(body.assetId)
    if (thesisId === null || assetId === null || (thesisId === undefined) === (assetId === undefined)) {
      return fail(422, "BAD_TARGET", "Send a whole number thesisId or assetId, not both")
    }
    if (body.rating !== "up" && body.rating !== "down") return fail(422, "BAD_RATING", "rating is up or down")
    if (body.category !== undefined && !FEEDBACK_CATEGORIES.includes(body.category as FeedbackCategory)) {
      return fail(422, "BAD_CATEGORY", `category is one of ${FEEDBACK_CATEGORIES.join(", ")}`)
    }
    const category = body.category as FeedbackCategory | undefined
    if (assetId !== undefined) {
      // the only rating on a whole asset is "a reason is missing", and only for something the holder owns
      if (body.rating !== "down" || category !== "missing_thesis") return fail(422, "BAD_RATING", "On an asset, only a missing reason can be reported")
      if (!(await profileView(id)).holdings.some((h) => h.assetId === assetId)) return fail(422, "NOT_HELD", "Add the holding first")
    } else if (category === "missing_thesis") {
      return fail(422, "BAD_CATEGORY", "missing_thesis is for an asset, not a reason")
    }

    const target = thesisId !== undefined ? `thesis:${thesisId}` : `asset:${assetId}`
    if (!(await claimFeedback(id, target))) return fail(429, "ALREADY_SENT", "You already told Centaur about this today")
    const feedback = (thesisId !== undefined ? { thesisId, rating: body.rating, category } : { assetId: assetId!, rating: body.rating, category }) as Feedback
    try {
      await sendFeedback(feedback)
    } catch (err) {
      await releaseFeedback(id, target)
      throw err
    }
    return NextResponse.json({ recorded: true })
  } catch (err) {
    return fromError(err)
  }
}
