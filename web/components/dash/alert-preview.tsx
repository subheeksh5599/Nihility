"use client"

import { formatDay } from "@/lib/rules"
import { tgParts } from "@/lib/tg-parts"
import { useRead } from "@/lib/client/use-read"

/** The bot links to the public site; inside the app the same page opens on this host. */
const inApp = (href: string) => {
  const u = new URL(href)
  return u.pathname.startsWith("/dashboard/") ? u.pathname : href
}

type Preview = { preview: { message: string; receivedAt: string; thesisId: number } | null }

/** The newest real end, as the bot wrote it, for someone who holds no reason yet. Nothing when there is none. */
export function AlertPreview() {
  const r = useRead<Preview>("/api/alert-preview")
  if (r.state !== "ready" || !r.data.preview) return null
  const p = r.data.preview
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm text-muted-foreground">When one ends, you get a message like this. This is the last real one, from {formatDay(p.receivedAt)}:</figcaption>
      <div className="rounded-2xl rounded-tl-sm border bg-background px-4 py-3 text-sm leading-relaxed">
        {tgParts(p.message).map((part, i) =>
          part.kind === "break" ? (
            <br key={i} />
          ) : part.kind === "bold" ? (
            <b key={i} className="font-medium">
              {part.text}
            </b>
          ) : part.kind === "link" ? (
            <a key={i} href={inApp(part.href)} className="text-primary underline underline-offset-4">
              {part.text}
            </a>
          ) : (
            <span key={i}>{part.text}</span>
          )
        )}
      </div>
      <span className="text-xs text-muted-foreground">On Telegram or email. Everything else waits for one round-up at the hour you pick.</span>
    </figure>
  )
}
