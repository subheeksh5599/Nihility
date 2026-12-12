"use client"

import Link from "next/link"
import { useState } from "react"

import { EndTag, ErrorNote, PageHeader, Panel, Rows, SideTag, SplitBar, Tag } from "@/components/dash/bits"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useNihility } from "@/lib/client/store"
import { useRead } from "@/lib/client/use-read"
import { horizonLabel } from "@/lib/rules"
import type { AssetView, SplitRow } from "@/lib/view-types"

type Filter = "all" | "invalidated" | "played_out" | "target_hit" | "expired"

function HoldingEnded({ assetId, name, filter }: { assetId: number; name: string; filter: Filter }) {
  const view = useRead<AssetView>(`/api/assets/${assetId}`)
  const split = useRead<SplitRow[]>(`/api/assets/${assetId}/split`)
  const adoptions = useNihility((s) => s.profile?.adoptions)
  const mine = new Set(adoptions?.map((a) => a.thesisId) ?? [])

  if (view.state === "loading") return <Rows n={1} />
  if (view.state === "error") return <ErrorNote message={`${name}: ${view.message}`} />
  const rows = view.data.ended.filter((t) => filter === "all" || t.end?.reason === filter)
  const splitById = new Map(split.state === "ready" ? split.data.map((s) => [s.thesisId, s]) : [])

  return (
    <Panel
      title={name}
      action={
        <Button size="sm" variant="ghost" nativeButton={false} render={<Link href={`/dashboard/asset/${assetId}`} />}>
          All reasons
        </Button>
      }
    >
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing ended here in the last 30 days{filter === "all" ? "" : " for this kind of end"}.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {rows.map((t) => {
            const s = splitById.get(t.id)
            return (
              <li key={t.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <EndTag reason={t.end?.reason} at={t.end?.at} />
                  <SideTag side={t.side} />
                  <Tag>{horizonLabel(t.horizon)}</Tag>
                  {mine.has(t.id) && <Tag className="bg-signal-soft text-signal">Your reason</Tag>}
                </div>
                <Link href={`/dashboard/reason/${t.id}`} className="leading-snug font-medium hover:underline hover:underline-offset-4">
                  {t.title}
                </Link>
                <p className="tripwire text-sm text-muted-foreground">
                  <span className="text-signal">Proven wrong if</span> {t.wrongIf}
                </p>
                {t.end?.reason === "invalidated" &&
                  (s ? (
                    <SplitBar split={s} />
                  ) : split.state === "loading" ? (
                    <span className="text-xs text-muted-foreground">Counting who still holds</span>
                  ) : split.state === "error" ? (
                    <span className="text-xs text-destructive">Still-holding split not available: {split.message}</span>
                  ) : null)}
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

function Totals({ ids }: { ids: number[] }) {
  // one row per holding; summed once all have loaded
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {ids.length === 0 ? null : <TotalsInner ids={ids} />}
    </div>
  )
}

function useSplits(ids: number[]) {
  // hooks in a fixed order: the holdings list is stable for a render
  return ids.map((id) => ({ id, s: useRead<SplitRow[]>(`/api/assets/${id}/split`) })) // eslint-disable-line react-hooks/rules-of-hooks
}

function TotalsInner({ ids }: { ids: number[] }) {
  const all = useSplits(ids)
  const ready = all.every((x) => x.s.state !== "loading")
  const rows = all.flatMap((x) => (x.s.state === "ready" ? x.s.data : []))
  const sum = (k: keyof SplitRow) => rows.reduce((n, r) => n + Number(r[k]), 0)
  const fig = (label: string, value: number | string, tone?: string) => (
    <div className="flex flex-col gap-1 rounded-xl border bg-card px-5 py-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={`num text-3xl tracking-tight ${tone ?? ""}`}>{ready ? value : "–"}</span>
    </div>
  )
  return (
    <>
      {fig("Reasons proven wrong on your holdings", rows.length)}
      {fig("Their backers still on the same side", sum("still"))}
      {fig("Of those, with no live reason left", sum("noLiveReason"), "text-short")}
    </>
  )
}

export default function EndedPage() {
  const profile = useNihility((s) => s.profile)
  const loading = useNihility((s) => s.loading)
  const [filter, setFilter] = useState<Filter>("all")
  const holdings = profile?.holdings ?? []

  return (
    <>
      <PageHeader title="Ended" sentence="Reasons on your holdings that ended in the last 30 days, why, and who kept holding after one was proven wrong." />
      {loading ? (
        <Rows n={2} />
      ) : holdings.length === 0 ? (
        <Panel>
          <p className="text-sm text-muted-foreground">Add a holding first; its ended reasons show up here.</p>
          <Button className="w-fit" nativeButton={false} render={<Link href="/dashboard" />}>
            Add a holding
          </Button>
        </Panel>
      ) : (
        <>
          <Totals key={holdings.map((h) => h.assetId).join(",")} ids={holdings.map((h) => h.assetId)} />
          <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)} className="max-w-full overflow-x-auto">
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="invalidated">Proven wrong</TabsTrigger>
              <TabsTrigger value="played_out">Played out</TabsTrigger>
              <TabsTrigger value="target_hit">Target hit</TabsTrigger>
              <TabsTrigger value="expired">Expired</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="grid grid-cols-1 gap-4">
            {holdings.map((h) => (
              <HoldingEnded key={h.assetId} assetId={h.assetId} name={h.name} filter={filter} />
            ))}
          </div>
        </>
      )}
    </>
  )
}
