"use client"

import { toast } from "@/components/ui/toast"
import { useNihility } from "@/lib/client/store"

/** Small text button to follow or unfollow a trader; alerts arrive in the daily run. */
export function FollowButton({ traderId, name }: { traderId: number; name: string }) {
  const following = useNihility((s) => Boolean(s.profile?.follows.some((f) => f.traderId === traderId)))
  const busy = useNihility((s) => Boolean(s.busy[`f:${traderId}`]))
  const follow = useNihility((s) => s.follow)
  const unfollow = useNihility((s) => s.unfollow)
  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={following}
      aria-label={following ? `Unfollow ${name}` : `Follow ${name}`}
      className="ms-2 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground disabled:opacity-50 aria-pressed:text-foreground"
      onClick={async () => {
        try {
          await (following ? unfollow(traderId) : follow(traderId))
        } catch (err) {
          toast.add({ title: "Not changed", description: (err as Error).message, type: "error" })
        }
      }}
    >
      {following ? "Following" : "Follow"}
    </button>
  )
}
