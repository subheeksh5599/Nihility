"use client"

import { UserCheckIcon, UserPlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { useNihility } from "@/lib/client/store"

/** Follow or unfollow a trader; their moves arrive in the holder’s round-up. Text link in tables, a button on the trader page. */
export function FollowButton({ traderId, name, variant = "link" }: { traderId: number; name: string; variant?: "link" | "button" }) {
  const following = useNihility((s) => Boolean(s.profile?.follows.some((f) => f.traderId === traderId)))
  const busy = useNihility((s) => Boolean(s.busy[`f:${traderId}`]))
  const follow = useNihility((s) => s.follow)
  const unfollow = useNihility((s) => s.unfollow)
  const onClick = async () => {
    try {
      await (following ? unfollow(traderId) : follow(traderId))
    } catch (err) {
      toast.add({ title: "Not changed", description: (err as Error).message, type: "error" })
    }
  }
  const label = following ? `Unfollow ${name}` : `Follow ${name}`
  if (variant === "button") {
    return (
      <Button variant={following ? "secondary" : "default"} disabled={busy} aria-pressed={following} aria-label={label} onClick={onClick}>
        {following ? <UserCheckIcon /> : <UserPlusIcon />}
        {following ? "Following" : "Follow"}
      </Button>
    )
  }
  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={following}
      aria-label={label}
      className="ms-2 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground disabled:opacity-50 aria-pressed:text-foreground"
      onClick={onClick}
    >
      {following ? "Following" : "Follow"}
    </button>
  )
}
