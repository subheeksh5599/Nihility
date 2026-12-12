"use client"

import { PlusIcon } from "lucide-react"
import { useParams } from "next/navigation"
import { useState } from "react"

import { AssetLogo, ErrorNote, PageHeader, ReasonCard, Rows } from "@/components/dash/bits"
import { PricePanel } from "@/components/dash/price"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"
import { useNihility } from "@/lib/client/store"
import { useRead } from "@/lib/client/use-read"
import { formatDay, rankReasons } from "@/lib/rules"
import type { AssetView } from "@/lib/view-types"

type Filter = "all" | "long" | "short"

export default function AssetPage() {
  const { id } = useParams<{ id: string }>()
  const view = useRead<AssetView>(`/api/assets/${id}`)
  const [tab, setTab] = useState<"live" | "ended">("live")
  const [side, setSide] = useState<Filter>("all")
  const held = useNihility((s) => s.profile?.holdings.some((h) => String(h.assetId) === id) ?? false)
  const addHolding = useNihility((s) => s.addHolding)
  const busy = useNihility((s) => Boolean(s.busy[`h:${id}`]))
  const ready = useNihility((s) => Boolean(s.profile))

  if (view.state === "loading") return <Rows n={4} />
  if (view.state === "error") return <ErrorNote message={view.message} />

  const { asset, live, ended, asOfDay, positioning: pos, price } = view.data
  const list = (tab === "live" ? rankReasons(live) : ended).filter((t) => side === "all" || t.side === side || t.side === "both")

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <AssetLogo src={asset.logoUrl} symbol={asset.symbol} className="size-12" />
        <div className="min-w-0 flex-1">
          <PageHeader
            title={asset.name}
            sentence={
              held
                ? "Read the reasons, then press “This is why I hold” on yours."
                : `Reasons traders with positions in ${asset.symbol} give today. Add it to your holdings to pick yours.`
            }
          />
        </div>
        {!held && ready && (
          <Button
            disabled={busy}
            onClick={async () => {
              try {
                await addHolding(asset.id)
                toast.add({ title: `${asset.name} added`, type: "success" })
              } catch (err) {
                toast.add({ title: "Not added", description: (err as Error).message, type: "error" })
              }
            }}
          >
            <PlusIcon />
            Add to holdings
          </Button>
        )}
      </div>

      {price && <PricePanel price={price} />}

      {pos && (
        <section className="flex flex-col gap-3 rounded-xl border bg-card p-5" aria-label="Open positions now">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-medium">Open positions now</h2>
            <span className="text-xs text-muted-foreground">{pos.distinctHoldersCount} traders hold it, as of {formatDay(pos.dataComputedAt)}</span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-md bg-muted" role="img" aria-label={`${pos.openLongPositionsCount} long, ${pos.openShortPositionsCount} short`}>
            <span className="h-full bg-long" style={{ width: `${pos.longPercentage}%` }} />
            <span className="h-full bg-short" style={{ width: `${pos.shortPercentage}%` }} />
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-long">
              <span className="num">{pos.openLongPositionsCount}</span> long, <span className="num">{Math.round(pos.longPercentage)}%</span>
            </span>
            <span className="text-short">
              <span className="num">{pos.openShortPositionsCount}</span> short, <span className="num">{Math.round(pos.shortPercentage)}%</span>
            </span>
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as "live" | "ended")}>
          <TabsList>
            <TabsTrigger value="live">Live ({live.length})</TabsTrigger>
            <TabsTrigger value="ended">Ended in 30 days ({ended.length})</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-3">
          <Tabs value={side} onValueChange={(v) => setSide(v as Filter)}>
            <TabsList>
              <TabsTrigger value="all">Both sides</TabsTrigger>
              <TabsTrigger value="long">Long</TabsTrigger>
              <TabsTrigger value="short">Short</TabsTrigger>
            </TabsList>
          </Tabs>
          {asOfDay && <span className="hidden text-xs text-muted-foreground md:inline">As of {formatDay(asOfDay)}</span>}
        </div>
      </div>

      {list.length === 0 ? (
        <p className="rounded-xl border bg-card px-5 py-8 text-sm text-muted-foreground">{tab === "live" ? "No live reasons on this side today." : "No reason on this side ended in the last 30 days."}</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {list.map((t) => (
            <ReasonCard key={t.id} thesis={t} assetHeld={held} />
          ))}
        </div>
      )}
    </>
  )
}
