"use client"

import { FollowButton } from "@/components/dash/follow"
import { ErrorNote, PageHeader, Panel, Rows } from "@/components/dash/bits"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useNihility } from "@/lib/client/store"
import { useRead } from "@/lib/client/use-read"
import type { ScoreboardView } from "@/lib/view-types"

export default function ScoreboardPage() {
  const holdings = useNihility((s) => s.profile?.holdings)
  const loading = useNihility((s) => s.loading)
  const ids = (holdings ?? []).map((h) => h.assetId).slice(0, 10)
  const path = loading ? null : ids.length ? `/api/scoreboard?assets=${[...ids].sort((a, b) => a - b).join(",")}` : "/api/scoreboard"
  const view = useRead<ScoreboardView>(path)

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
                  {view.data.rows.slice(0, 100).map((r) => (
                    <TableRow key={r.traderId}>
                      <TableCell className="max-w-[240px] truncate font-medium">
                        {r.profileUrl ? (
                          <a href={r.profileUrl} target="_blank" rel="noreferrer noopener" className="hover:underline hover:underline-offset-4">
                            {r.name}
                          </a>
                        ) : (
                          r.name
                        )}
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
          <span className="text-xs text-muted-foreground">Counts are at least: each reason lists up to 50 backers and hidden traders are left out. A reason that reads live again drops out of the next count.</span>
        </Panel>
      )}
    </>
  )
}
