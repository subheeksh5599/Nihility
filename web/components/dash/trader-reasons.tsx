"use client"

import { useState } from "react"

import { CheckIcon, LinkIcon } from "lucide-react"
import Link from "next/link"

import { AssetLogo, EndTag, ErrorNote, Panel, Rows, SideTag, Tag } from "@/components/dash/bits"
import { Button } from "@/components/ui/button"
import { useRead } from "@/lib/client/use-read"
import { formatDay, horizonLabel, traderReasonLine } from "@/lib/rules"
import { cn } from "@/lib/utils"
import type { TraderReasonsView } from "@/lib/view-types"

type Row = TraderReasonsView["live"][number]

function Count({ label, n, tone, note }: { label: string; n: number; tone?: "short"; note: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn("num text-3xl tracking-tight", tone === "short" && n > 0 && "text-short")}>{n}</span>
      <span className="text-xs text-muted-foreground">{note}</span>
    </div>
  )
}

function Holding({ row }: { row: Row }) {
  if (!row.holding) return <Tag>Not holding it now</Tag>
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      Holding <SideTag side={row.holding} />
    </span>
  )
}

function ReasonRow({ row, bare }: { row: Row; bare: boolean }) {
  const wrongButHeld = row.endReason === "invalidated" && row.side !== "both" && row.holding === row.side
  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        {row.asset ? (
          <Link href={`/dashboard/asset/${row.asset.id}`} className="flex items-center gap-1.5 text-sm font-medium hover:underline hover:underline-offset-4">
            <AssetLogo src={row.asset.logoUrl} symbol={row.asset.symbol} className="size-5 p-0.5" />
            {row.asset.symbol}
          </Link>
        ) : null}
        <SideTag side={row.side} />
        {row.endReason ? <EndTag reason={row.endReason} at={row.endAt} /> : <Tag>{horizonLabel(row.horizon)}</Tag>}
        {wrongButHeld && (
          <span className="inline-flex h-6 items-center rounded-md bg-short px-2 text-xs font-medium text-white">
            Still holding{bare ? ", no live reason left" : ""}
          </span>
        )}
      </div>
      <Link href={`/dashboard/reason/${row.thesisId}`} className="leading-snug font-medium hover:underline hover:underline-offset-4">
        {row.title}
      </Link>
      {!row.endReason && (
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-signal">Proven wrong if</span> {row.wrongIf}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        {!wrongButHeld && <Holding row={row} />}
        <span>
          <span className="num">{row.backerCount}</span> {row.backerCount === 1 ? "trader backs" : "traders back"} it
        </span>
        {row.lastVoicedAt && <span>they last voiced it {formatDay(row.lastVoicedAt)}</span>}
      </div>
    </li>
  )
}

function Share({ line }: { line: string }) {
  const [copied, setCopied] = useState(false)
  const url = typeof window === "undefined" ? "" : window.location.href.split("?")[0]
  const post = `https://x.com/intent/post?text=${encodeURIComponent(`${line}\n\nChecked on Nihility, built on @centaur_io data`)}&url=${encodeURIComponent(url)}`
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" nativeButton={false} render={<a href={post} target="_blank" rel="noreferrer noopener" />}>
        Post on X
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={async () => {
          await navigator.clipboard.writeText(url).catch(() => undefined)
          setCopied(true)
          setTimeout(() => setCopied(false), 1800)
        }}
      >
        {copied ? <CheckIcon /> : <LinkIcon />}
        {copied ? "Copied" : "Copy link"}
      </Button>
    </div>
  )
}

/** The account check: one trader's reasons, which ended, and which they kept holding after being proven wrong. */
export function TraderReasons({ traderId, label }: { traderId: number; label: string }) {
  const view = useRead<TraderReasonsView>(`/api/traders/${traderId}/reasons`)
  if (view.state === "loading")
    return (
      <Panel title="Their reasons">
        <p className="mb-3 text-sm text-muted-foreground">Reading the reasons on every asset they hold or posted about lately. The first read of an account takes a few seconds.</p>
        <Rows n={3} />
      </Panel>
    )
  if (view.state === "error") return <ErrorNote message={view.message} />
  const r = view.data
  const bare = new Set(r.noLiveReasonIds)
  const line = traderReasonLine(label, r)
  return (
    <section className="flex flex-col gap-4" aria-label="Their reasons">
      <div className="flex flex-col gap-5 rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="text-lg font-medium tracking-tight">Their reasons</h2>
            <p className="max-w-[60ch] text-sm text-muted-foreground">
              What they argue for their positions, what ended, and what they kept after their own reason was proven wrong. As of{" "}
              <span className="num">{new Date(r.readAt).toISOString().slice(11, 16)} UTC</span>.
            </p>
          </div>
          <Share line={line} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Count label="Live reasons" n={r.live.length} note="they back now, with what would prove each wrong" />
          <Count label="Proven wrong" n={r.provenWrong} note="ended in the last 30 days as invalidated" />
          <Count
            label="Proven wrong, still holding"
            n={r.stillHolding}
            tone="short"
            note={r.stillHolding ? `${r.stillHoldingNoLiveReason} with no live reason of theirs left on that side` : "nothing held past a proven-wrong reason"}
          />
        </div>
      </div>

      {r.ended.length > 0 && (
        <Panel title={`Ended (${r.ended.length})`}>
          <ul className="flex flex-col divide-y">
            {r.ended.map((row) => (
              <ReasonRow key={row.thesisId} row={row} bare={bare.has(row.thesisId)} />
            ))}
          </ul>
        </Panel>
      )}

      <Panel title={`Live (${r.live.length})`}>
        {r.live.length === 0 ? (
          <p className="text-sm text-muted-foreground">No live reason of theirs on the assets they hold or posted about lately.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {r.live.map((row) => (
              <ReasonRow key={row.thesisId} row={row} bare={false} />
            ))}
          </ul>
        )}
      </Panel>

      {r.unread > 0 && (
        <p className="rounded-lg border bg-muted px-4 py-3 text-sm">
          Centaur did not answer for {r.unread} of the reasons Nihility tried to read, so these counts may be short. Reload in a minute to read them again.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        At least these: Centaur lists reasons per asset, not per trader, so Nihility read {r.scannedReasons} reasons (the top live ones and every one that ended in the last 30 days) on the{" "}
        {r.scannedAssets} assets they hold or posted about most, and kept the ones that name them as a backer. “Holding” is their open position on that asset now, as
        Centaur records it. Read {new Date(r.readAt).toISOString().slice(11, 16)} UTC; each Centaur answer is at most 15 minutes old.
      </p>
    </section>
  )
}
