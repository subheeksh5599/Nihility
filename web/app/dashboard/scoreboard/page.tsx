"use client"

import Link from "next/link"
import { useMemo, useState } from "react"

import { FollowButton } from "@/components/dash/follow"
import { ErrorNote, PageHeader, Panel, Rows } from "@/components/dash/bits"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useNihility } from "@/lib/client/store"
import { useRead } from "@/lib/client/use-read"
import { viewScoreboard, type ScoreSort } from "@/lib/rules"
import type { ScoreboardView } from "@/lib/view-types"

export default function ScoreboardPage() {
  const holdings = useNihility((s) => s.profile?.holdings)
  const loading = useNihility((s) => s.loading)
  const ids = (holdings ?? []).map((h) => h.assetId).slice(0, 10)
  const path = loading ? null : ids.length ? `/api/scoreboard?assets=${[...ids].sort((a, b) => a - b).join(",")}` : "/api/scoreboard"
  const view = useRead<ScoreboardView>(path)
  const [sort, setSort] = useState<ScoreSort>("ended")
  const [q, setQ] = useState("")
  const [scoredOnly, setScoredOnly] = useState(false)
  const rows = useMemo(
    () => (view.state === "ready" ? viewScoreboard(view.data.rows, { q, sort, minEnded: scoredOnly ? view.data.minSample : 1 }) : []),
    [view, q, sort, scoredOnly]
  )

  return (
    <>
      <PageHeader
        title="Scoreboard"
        sentence={
          ids.length
            ? "Traders who backed reasons that ended on your holdings in the last 30 days, and how those reasons ended."
            : "Traders who backed reasons that ended in the last 30 days on Bitcoin, NVIDIA, the S&P 500 and gold. Add holdings to score your own."
        }
      />
      {(loading || view.state === "loading") && <Rows n={3} />}
      {view.state === "error" && <ErrorNote message={view.message} />}
      {view.state === "ready" && (
        <Panel
          title={`${view.data.rows.length} traders over ${view.data.endedReasons} ended reasons`}
          action={<span className="text-xs text-muted-foreground">Share shown from {view.data.minSample} reasons up</span>}
        >
          <div className="flex flex-wrap items-center gap-3">
            <Tabs value={sort} onValueChange={(v) => setSort(v as ScoreSort)} className="max-w-full overflow-x-auto">
              <TabsList>
                <TabsTrigger value="ended">Most ended</TabsTrigger>
                <TabsTrigger value="least-wrong">Least often wrong</TabsTrigger>
                <TabsTrigger value="most-wrong">Most often wrong</TabsTrigger>
                <TabsTrigger value="played-out">Most played out</TabsTrigger>
              </TabsList>
            </Tabs>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input type="checkbox" checked={scoredOnly} onChange={(e) => setScoredOnly(e.target.checked)} className="size-4 accent-foreground" />
              Only from {view.data.minSample} ended reasons
            </label>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a trader" aria-label="Find a trader" className="h-8 w-full bg-background sm:ms-auto sm:w-56" />
          </div>
          {view.data.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reason ended on these assets in the last 30 days.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Trader</TableHead>
                    <TableHead className="text-right">Ended</TableHead>
                    <TableHead className="text-right">Proven wrong</TableHead>
                    <TableHead className="text-right">Played out</TableHead>
                    <TableHead className="text-right">Target hit</TableHead>
                    <TableHead className="text-right">Expired</TableHead>
                    <TableHead className="text-right">Share proven wrong</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.slice(0, 100).map((r) => (
                    <TableRow key={r.traderId}>
                      <TableCell className="max-w-[240px] truncate font-medium">
                        <Link href={`/dashboard/trader/${r.traderId}`} className="hover:underline hover:underline-offset-4">
                          {r.name}
                        </Link>
                        <FollowButton traderId={r.traderId} name={r.name} />
                      </TableCell>
                      <TableCell className="num text-right">{r.ended}</TableCell>
                      <TableCell className="num text-right text-short">{r.invalidated}</TableCell>
                      <TableCell className="num text-right">{r.played_out}</TableCell>
                      <TableCell className="num text-right">{r.target_hit}</TableCell>
                      <TableCell className="num text-right text-muted-foreground">{r.expired}</TableCell>
                      <TableCell className="num text-right">{r.wrongShare == null ? <span className="text-muted-foreground">too few</span> : `${Math.round(r.wrongShare * 100)}%`}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {view.data.rows.length > 0 && rows.length === 0 && <p className="text-sm text-muted-foreground">No trader matches.</p>}
          <span className="text-xs text-muted-foreground">Counts are at least: each reason lists up to 50 backers and hidden traders are left out. A reason that reads live again drops out of the next count.</span>
        </Panel>
      )}
    </>
  )
}
