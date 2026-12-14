"use client"

import { CheckIcon, Loader2Icon } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { useNihility } from "@/lib/client/store"

const WRONG = [
  ["wrong_side", "Wrong side"],
  ["stale", "Out of date"],
  ["off_topic", "Off topic"],
  ["wrong_merge", "Two claims in one"],
  ["other", "Something else"],
] as const

function useFeedback(target: string) {
  const sent = useNihility((s) => Boolean(s.feedbackSent[target]))
  const busy = useNihility((s) => Boolean(s.busy[`fb:${target}`]))
  const ready = useNihility((s) => Boolean(s.profile))
  const feedback = useNihility((s) => s.feedback)
  return { sent, busy, ready, feedback }
}

const failed = (err: unknown) => toast.add({ title: "Not sent", description: (err as Error).message, type: "error" })

/** Rate a reason as Centaur reads it. Goes to Centaur's own feedback, one per holder and day. */
export function ReasonFeedback({ thesisId }: { thesisId: number }) {
  const { sent, busy, ready, feedback } = useFeedback(`thesis:${thesisId}`)
  const [choosing, setChoosing] = useState(false)
  if (sent) {
    return (
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <CheckIcon className="size-4" aria-hidden />
        Sent to Centaur, who reads these to fix their reasons.
      </p>
    )
  }
  const send = (rating: "up" | "down", category?: string) => feedback({ thesisId }, rating, category).catch(failed)
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-muted-foreground">Does Centaur read this reason right?</span>
      {choosing ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label="What is wrong with it">
          {WRONG.map(([category, label]) => (
            <Button key={category} size="sm" variant="outline" disabled={busy || !ready} onClick={() => send("down", category)}>
              {label}
            </Button>
          ))}
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setChoosing(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy || !ready} onClick={() => send("up")}>
            {busy ? <Loader2Icon className="animate-spin" /> : null}
            Reads right
          </Button>
          <Button size="sm" variant="outline" disabled={busy || !ready} onClick={() => setChoosing(true)}>
            Something is off
          </Button>
        </div>
      )}
    </div>
  )
}

/** On a holding with no live reason: tell Centaur one is missing. */
export function MissingReason({ assetId }: { assetId: number }) {
  const { sent, busy, ready, feedback } = useFeedback(`asset:${assetId}`)
  if (sent) return <span className="text-xs text-muted-foreground">Centaur has been told.</span>
  return (
    <Button size="sm" variant="ghost" className="w-fit px-0 text-muted-foreground" disabled={busy || !ready} onClick={() => feedback({ assetId }, "down", "missing_thesis").catch(failed)}>
      {busy ? <Loader2Icon className="animate-spin" /> : null}
      Tell Centaur a reason is missing
    </Button>
  )
}
