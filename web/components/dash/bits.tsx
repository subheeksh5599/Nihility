"use client"

import { useState } from "react"

import { CheckIcon, ExternalLinkIcon, Loader2Icon } from "lucide-react"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import type { Citation, Side, Thesis } from "@/lib/centaur/types"
import { useNihility } from "@/lib/client/store"
import { endLabel, formatDay, horizonLabel, SIDE_LABEL, type StillHoldingSplit } from "@/lib/rules"
import { cn } from "@/lib/utils"

export function PageHeader({ title, sentence, children }: { title: string; sentence?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl font-medium tracking-tight">{title}</h1>
        {sentence && <p className="max-w-[68ch] text-sm text-muted-foreground">{sentence}</p>}
      </div>
      {children}
    </div>
  )
}

export function SideTag({ side, className }: { side: Side | string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-md px-2 text-xs font-medium",
        side === "long" && "bg-long-soft text-long",
        side === "short" && "bg-short-soft text-short",
        side !== "long" && side !== "short" && "bg-muted text-muted-foreground",
        className
      )}
    >
      {SIDE_LABEL[side as Side] ?? side}
    </span>
  )
}

export function Tag({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex h-6 items-center rounded-md bg-muted px-2 text-xs text-muted-foreground", className)}>{children}</span>
}

export function EndTag({ reason, at }: { reason: string | null | undefined; at: string | null | undefined }) {
  return (
    <span className={cn("inline-flex h-6 items-center rounded-md px-2 text-xs font-medium", reason === "invalidated" ? "bg-short-soft text-short" : "bg-muted text-foreground")}>
      {endLabel(reason)} as of {formatDay(at)}
    </span>
  )
}

export function AssetLogo({ src, symbol, className }: { src: string | null | undefined; symbol: string; className?: string }) {
  // logos come from third-party hosts; a broken one falls back to the ticker instead of an empty box
  const [broken, setBroken] = useState(false)
  if (!src || broken) {
    return <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-md bg-muted num text-[11px] text-muted-foreground", className)}>{symbol.slice(0, 4)}</span>
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={36} height={36} onError={() => setBroken(true)} className={cn("size-9 shrink-0 rounded-md bg-muted object-contain p-1", className)} loading="lazy" />
}

export function ErrorNote({ message, className }: { message: string; className?: string }) {
  return <p className={cn("rounded-lg border border-destructive/30 bg-short-soft px-4 py-3 text-sm text-short", className)}>{message}</p>
}

export function Rows({ n = 3, className }: { n?: number; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3", className)} aria-label="Loading">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} className="h-24 w-full rounded-xl" />
      ))}
    </div>
  )
}

export function Panel({ title, action, children, className }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-5", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-medium">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

/** The bright element: of the backers still on the side of a reason proven wrong, how many have no live reason left. */
export function SplitBar({ split, size = "md" }: { split: StillHoldingSplit; size?: "md" | "lg" }) {
  const total = Math.max(split.backers, 1)
  const gone = split.backers - split.still
  const seg = (n: number) => `${(n / total) * 100}%`
  return (
    <div className="flex flex-col gap-3">
      <div className={cn("flex w-full overflow-hidden rounded-md bg-muted", size === "lg" ? "h-4" : "h-2.5")} role="img" aria-label={`${split.noLiveReason} still hold with no live reason, ${split.otherLiveReason} hold for another live reason, ${gone} no longer hold this side, of ${split.backers} backers`}>
        <span className="h-full bg-short" style={{ width: seg(split.noLiveReason) }} />
        <span className="h-full bg-[color-mix(in_oklab,var(--short)_35%,white)]" style={{ width: seg(split.otherLiveReason) }} />
      </div>
      <dl className="grid grid-cols-3 gap-3 text-sm">
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">No live reason left</dt>
          <dd className="num text-lg text-short">{split.noLiveReason}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">Another live reason</dt>
          <dd className="num text-lg">{split.otherLiveReason}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">No longer on this side</dt>
          <dd className="num text-lg text-muted-foreground">{gone}</dd>
        </div>
      </dl>
    </div>
  )
}

export function Citations({ items }: { items: Citation[] }) {
  if (!items.length) return null
  return (
    <ul className="flex flex-col gap-2">
      {items.map((c) => (
        <li key={c.url} className="text-sm">
          <a href={c.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-start gap-1.5 text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
            <ExternalLinkIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span>{c.title}</span>
          </a>
          {c.publishedOn && <span className="ms-5 block text-xs text-muted-foreground">Published {formatDay(c.publishedOn)}</span>}
        </li>
      ))}
    </ul>
  )
}

export function AdoptButton({ thesis, assetHeld, size = "default" }: { thesis: Pick<Thesis, "id" | "title">; assetHeld: boolean; size?: "default" | "sm" }) {
  const adopted = useNihility((s) => s.profile?.adoptions.some((a) => a.thesisId === thesis.id) ?? false)
  const busy = useNihility((s) => Boolean(s.busy[`a:${thesis.id}`]))
  const ready = useNihility((s) => Boolean(s.profile))
  const adopt = useNihility((s) => s.adopt)
  const unadopt = useNihility((s) => s.unadopt)
  const linked = useNihility((s) => Boolean(s.profile?.telegram.linked))
  if (!assetHeld) return null
  const onClick = async () => {
    try {
      if (adopted) {
        await unadopt(thesis.id)
        toast.add({ title: "Removed from your reasons", type: "info" })
      } else {
        await adopt(thesis.id)
        toast.add({
          title: "Added to your reasons",
          description: linked ? "You will hear on Telegram when it ends or reads live again." : "Connect Telegram on the Alerts page to be told when it ends.",
          type: "success",
        })
      }
    } catch (err) {
      toast.add({ title: "Not saved", description: (err as Error).message, type: "error" })
    }
  }
  return (
    <Button size={size} variant={adopted ? "secondary" : "outline"} disabled={busy || !ready} onClick={onClick} aria-pressed={adopted}>
      {busy ? <Loader2Icon className="animate-spin" /> : adopted ? <CheckIcon /> : null}
      {adopted ? "Why I hold" : "This is why I hold"}
    </Button>
  )
}

/** One reason as a card: claim, the tripwire, time frame and backers. */
export function ReasonCard({ thesis, assetHeld, emphasis }: { thesis: Thesis; assetHeld: boolean; emphasis?: boolean }) {
  return (
    <article className={cn("flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-5", emphasis && "border-signal/40")}>
      <div className="flex flex-wrap items-center gap-2">
        <SideTag side={thesis.side} />
        {thesis.kind === "standard" ? <Tag>{horizonLabel(thesis.horizon)}</Tag> : <Tag>Chart readings, no single claim</Tag>}
        {thesis.kind === "standard" && <Tag>{thesis.category}</Tag>}
        {thesis.end ? <EndTag reason={thesis.end.reason} at={thesis.end.at} /> : null}
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-lg leading-snug font-medium">
          <Link href={`/dashboard/reason/${thesis.id}`} className="hover:underline hover:decoration-border hover:underline-offset-4">
            {thesis.title}
          </Link>
        </h3>
        <p className="text-sm text-muted-foreground">{thesis.mustBeTrue}</p>
      </div>
      <div className="tripwire flex flex-col gap-1">
        <span className="text-xs font-medium text-signal">Proven wrong if</span>
        <p className="text-sm">{thesis.wrongIf}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">
          <span className="num text-foreground">{thesis.backerCount}</span> {thesis.backerCount === 1 ? "trader backs" : "traders back"} it
          {thesis.end ? "" : `, first voiced ${formatDay(thesis.firstVoicedAt)}`}
        </span>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" nativeButton={false} render={<Link href={`/dashboard/reason/${thesis.id}`} />}>
            Open
          </Button>
          <AdoptButton thesis={thesis} assetHeld={assetHeld} size="sm" />
        </div>
      </div>
    </article>
  )
}
