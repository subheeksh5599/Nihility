"use client"

import Link from "next/link"
import { useParams } from "next/navigation"

import { AssetLogo, ErrorNote, PageHeader, Panel, Rows, SideTag } from "@/components/dash/bits"
import { FollowButton } from "@/components/dash/follow"
import { TraderReasons } from "@/components/dash/trader-reasons"
import { money, pctSigned } from "@/components/dash/price"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useRead } from "@/lib/client/use-read"
import { formatDay } from "@/lib/rules"
import type { TraderView } from "@/lib/view-types"

const MOVE: Record<string, string> = { open: "Opened", add: "Added to", reduce: "Trimmed", close: "Closed" }

function Stat({ label, win, median, n }: { label: string; win: number | null; median: number | null; n: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="num text-2xl tracking-tight">{win == null ? "–" : `${Math.round(win)}%`}</span>
      <span className="text-xs text-muted-foreground">
        won, median <span className={`num ${median == null ? "" : median >= 0 ? "text-long" : "text-short"}`}>{pctSigned(median)}</span> over <span className="num">{n}</span> position{n === 1 ? "" : "s"}
      </span>
    </div>
  )
}

export default function TraderPage() {
  const { id } = useParams<{ id: string }>()
  const view = useRead<TraderView>(`/api/traders/${id}`)
  if (view.state === "loading") return <Rows n={4} />
  if (view.state === "error") return <ErrorNote message={view.message} />
  const t = view.data
  const sentence = (
    <>
      {t.platform ? `Posts on ${t.platform}` : "Trader"}
      {t.handle ? ` as ${t.handle}` : ""}. Positions and moves as Centaur recorded them.
      {t.profileUrl && (
        <>
          {" "}
          <a href={t.profileUrl} target="_blank" rel="noreferrer noopener" className="underline underline-offset-4">
            Their profile
          </a>
        </>
      )}
    </>
  )
  return (
    <>
      <PageHeader title={t.name} sentence={sentence}>
        <FollowButton traderId={t.traderId} name={t.name} variant="button" />
      </PageHeader>

      <section className="grid grid-cols-1 gap-4 rounded-xl border bg-card p-5 sm:grid-cols-3" aria-label="Record">
        <Stat label="Last day" win={t.windows.d1.winRate} median={t.windows.d1.median} n={t.windows.d1.positions} />
        <Stat label="Last 7 days" win={t.windows.d7.winRate} median={t.windows.d7.median} n={t.windows.d7.positions} />
        <Stat label="Last 30 days" win={t.windows.d30.winRate} median={t.windows.d30.median} n={t.windows.d30.positions} />
      </section>

      <TraderReasons traderId={t.traderId} label={t.handle ? `@${t.handle}` : t.name} />

      <Panel title={`Open now (${t.open.length})`}>
        {t.open.length === 0 ? (
          <p className="text-sm text-muted-foreground">No open positions.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Asset</TableHead>
                  <TableHead>Side</TableHead>
                  <TableHead className="text-right">Got in</TableHead>
                  <TableHead className="text-right">Now</TableHead>
                  <TableHead className="text-right">Return</TableHead>
                  <TableHead className="text-right">Since</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {t.open.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      {o.asset ? (
                        <Link href={`/dashboard/asset/${o.asset.id}`} className="flex items-center gap-2 font-medium hover:underline hover:underline-offset-4">
                          <AssetLogo src={o.asset.logoUrl} symbol={o.asset.symbol} className="size-6" />
                          {o.asset.symbol}
                        </Link>
                      ) : (
                        "–"
                      )}
                    </TableCell>
                    <TableCell>
                      <SideTag side={o.direction} />
                    </TableCell>
                    <TableCell className="num text-right">{money(o.openPrice, o.quote)}</TableCell>
                    <TableCell className="num text-right">{money(o.currentPrice, o.quote)}</TableCell>
                    <TableCell className={`num text-right ${o.ret == null ? "text-muted-foreground" : o.ret >= 0 ? "text-long" : "text-short"}`}>{pctSigned(o.ret)}</TableCell>
                    <TableCell className="num text-right text-muted-foreground">{formatDay(o.openAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Panel>

      <Panel title="Moves in the last 30 days">
        {t.moves.length === 0 ? (
          <p className="text-sm text-muted-foreground">No moves in the last 30 days.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {t.moves.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm first:pt-0 last:pb-0">
                <span className="num w-20 text-muted-foreground">{formatDay(m.at)}</span>
                <span>{MOVE[m.type] ?? m.type}</span>
                {m.direction && <SideTag side={m.direction} />}
                {m.asset ? (
                  <Link href={`/dashboard/asset/${m.asset.id}`} className="font-medium hover:underline hover:underline-offset-4">
                    {m.asset.symbol}
                  </Link>
                ) : null}
                {m.price != null && <span className="num ms-auto text-muted-foreground">at {money(m.price, m.quote)}</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  )
}
