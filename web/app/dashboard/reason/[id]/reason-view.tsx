"use client"

import { CheckIcon, LinkIcon } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { useParams } from "next/navigation"
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts"

import { AdoptButton, Citations, EndTag, ErrorNote, Panel, Rows, SideTag, SplitBar, Tag } from "@/components/dash/bits"
import { Button } from "@/components/ui/button"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useNihility } from "@/lib/client/store"
import { ReasonFeedback } from "@/components/dash/feedback"
import { FollowButton } from "@/components/dash/follow"
import { useRead } from "@/lib/client/use-read"
import { endLabel, formatDay, horizonLabel } from "@/lib/rules"
import type { ReasonView } from "@/lib/view-types"

const chartConfig = { voices: { label: "Reasons voiced", color: "var(--signal)" } } satisfies ChartConfig

function monthLabel(m: string) {
  const [y, mo] = m.split("-").map(Number)
  return new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" })
}

const pct = (v: number | null) => (v == null ? "–" : `${v.toFixed(0)}%`)
const ret = (v: number | null) => (v == null ? "–" : `${v > 0 ? "+" : v < 0 ? "−" : "+"}${Math.abs(v).toFixed(1)}%`)

function Share({ title }: { title: string }) {
  const [copied, setCopied] = useState(false)
  const url = typeof window === "undefined" ? "" : window.location.href.split("#")[0]
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          await navigator.clipboard.writeText(url)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        }}
      >
        {copied ? <CheckIcon /> : <LinkIcon />}
        {copied ? "Link copied" : "Copy link"}
      </Button>
      <Button variant="outline" size="sm" nativeButton={false} render={<a href={`https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer noopener" />}>
        Post on X
      </Button>
    </div>
  )
}

interface Snapshot {
  day: string
  state: string
  backers: number
  importance: number
  holding: number | null
}

function Snapshots({ id }: { id: string }) {
  const snaps = useRead<Snapshot[]>(`/api/reasons/${id}/snapshots`)
  if (snaps.state !== "ready" || snaps.data.length === 0) return null
  return (
    <Panel title="Daily record since followed">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Day</TableHead>
              <TableHead>State</TableHead>
              <TableHead className="text-right">Backers</TableHead>
              <TableHead className="text-right">Change</TableHead>
              <TableHead className="text-right">Still holding the side</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {snaps.data
              .map((s, i, all) => ({ ...s, change: i ? s.backers - all[i - 1].backers : null }))
              .reverse()
              .slice(0, 30)
              .map((s) => (
                <TableRow key={s.day}>
                  <TableCell className="num">{formatDay(s.day)}</TableCell>
                  <TableCell>{s.state === "ended" ? "Ended" : "Live"}</TableCell>
                  <TableCell className="num text-right">{s.backers}</TableCell>
                  <TableCell className="num text-right text-muted-foreground">{s.change == null ? "–" : s.change > 0 ? `+${s.change}` : s.change < 0 ? `−${Math.abs(s.change)}` : "0"}</TableCell>
                  <TableCell className="num text-right">{s.holding ?? "–"}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>
      <span className="text-xs text-muted-foreground">Recorded once a day by Nihility’s own read, for reasons someone follows.</span>
    </Panel>
  )
}

export function ReasonView() {
  const { id } = useParams<{ id: string }>()
  const view = useRead<ReasonView>(`/api/reasons/${id}`)
  const held = useNihility((s) => (view.state === "ready" ? (s.profile?.holdings.some((h) => h.assetId === view.data.asset?.id) ?? false) : false))

  if (view.state === "loading") return <Rows n={4} />
  if (view.state === "error") return <ErrorNote message={view.message} />
  const r = view.data
  const t = r.thesis
  const stillLong = r.sideHeld.long
  const stillShort = r.sideHeld.short

  return (
    <>
      <div className="flex flex-col gap-3">
        {r.asset && (
          <Link href={`/dashboard/asset/${r.asset.id}`} className="w-fit text-sm text-muted-foreground hover:text-foreground">
            {r.asset.name}, all reasons
          </Link>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <SideTag side={t.side} />
          <Tag>{horizonLabel(t.horizon)}</Tag>
          <Tag>{t.category}</Tag>
          {t.end ? <EndTag reason={t.end.reason} at={t.end.at} /> : <Tag>Live</Tag>}
        </div>
        <h1 className="max-w-[40ch] text-2xl leading-tight font-medium tracking-tight md:text-3xl">{t.title}</h1>
        <p className="max-w-[72ch] text-muted-foreground">{t.statement}</p>
        <Share title={t.title} />
        {held && (
          // on narrow screens the side panel falls below a long backer table, so the one action sits here too
          <div className="flex flex-wrap items-center gap-3 lg:hidden">
            <AdoptButton thesis={t} assetHeld />
            <span className="text-sm text-muted-foreground">Mark it and Nihility tells you the day it ends.</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted-foreground">What must be true</span>
              <p>{t.mustBeTrue}</p>
            </div>
            <div className="tripwire flex flex-col gap-1">
              <span className="text-xs font-medium text-signal">Proven wrong if</span>
              <p>{t.wrongIf}</p>
            </div>
          </Panel>

          {t.end && (
            <Panel title={`${endLabel(t.end.reason)} as of ${formatDay(t.end.at)}`}>
              <p className="text-sm text-muted-foreground">
                {t.end.reason === "invalidated"
                  ? "Two independent checks agreed the condition above came true. The verdict and its sources are Centaur's, not ours."
                  : t.end.reason === "expired"
                    ? "Its time frame ran out without the claim being settled either way."
                    : t.end.reason === "played_out"
                      ? "What it predicted happened."
                      : "It reached the level it named."}{" "}
                An ended reason can read live again; Nihility follows up if it does.
              </p>
              {r.split && (
                <div className="flex flex-col gap-3 rounded-lg border border-short/25 p-4">
                  <span className="text-sm font-medium">
                    {r.split.still} of {r.split.backers} backers still hold {t.side} after it was proven wrong
                  </span>
                  <SplitBar split={r.split} size="lg" />
                  <span className="text-xs text-muted-foreground">Counts are at least: the backer list stops at 50 and hidden traders are left out.</span>
                </div>
              )}
              <Citations items={t.end.check?.citations ?? []} />
            </Panel>
          )}

          {r.contextNote && (
            <Panel title="Latest check">
              <p className="text-sm">{r.contextNote.text}</p>
              <span className="text-xs text-muted-foreground">Checked {formatDay(r.contextNote.checkedAt)}</span>
              <Citations items={r.contextNote.citations} />
            </Panel>
          )}

          <Panel title="Traders voicing it, by month" action={<span className="text-xs text-muted-foreground">This month in blue</span>}>
            {r.timeline.length < 2 ? (
              <p className="text-sm text-muted-foreground">Not enough history yet to draw a line.</p>
            ) : (
              <ChartContainer config={chartConfig} className="aspect-auto h-56 w-full">
                <BarChart data={r.timeline} margin={{ left: -16, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} strokeDasharray="2 4" />
                  <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} axisLine={false} tickMargin={8} className="num" />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} className="num" />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent labelFormatter={(v) => monthLabel(String(v))} />} />
                  <Bar dataKey="voices" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                    {r.timeline.map((m, i) => (
                      <Cell key={m.month} fill={i === r.timeline.length - 1 ? "var(--signal)" : "var(--chart-2)"} />
                    ))}
                  </Bar>
                </BarChart>
              </ChartContainer>
            )}
            <span className="text-xs text-muted-foreground">
              At least: rebuilt from {r.timelineReturned} post dates returned of {r.timelineTotal} reasons these backers gave.
            </span>
          </Panel>

          <Snapshots id={id} />

          <Panel title={`Backers (${r.backersTotal})`}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Trader</TableHead>
                    <TableHead>Holding now</TableHead>
                    <TableHead className="text-right">Open return</TableHead>
                    <TableHead className="text-right">30-day win rate</TableHead>
                    <TableHead className="text-right">30-day median</TableHead>
                    <TableHead className="text-right">Last voiced</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {r.backers.map((b) => (
                    <TableRow key={b.traderId}>
                      <TableCell className="max-w-[220px]">
                        <Link href={`/dashboard/trader/${b.traderId}`} className="truncate font-medium hover:underline hover:underline-offset-4">
                          {b.name}
                        </Link>
                        {!b.counts && <span className="ms-2 text-xs text-muted-foreground">not counted</span>}
                        <FollowButton traderId={b.traderId} name={b.name} />
                      </TableCell>
                      <TableCell>{b.holding ? <SideTag side={b.holding} /> : <span className="text-sm text-muted-foreground">No position</span>}</TableCell>
                      <TableCell className={`num text-right ${b.openReturn == null ? "text-muted-foreground" : b.openReturn >= 0 ? "text-long" : "text-short"}`}>{ret(b.openReturn)}</TableCell>
                      <TableCell className="num text-right">{pct(b.winRate30d)}</TableCell>
                      <TableCell className="num text-right">{ret(b.medianReturn30d)}</TableCell>
                      <TableCell className="num text-right text-muted-foreground">{formatDay(b.lastVoicedAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {r.backersReturned < r.backersTotal && <span className="text-xs text-muted-foreground">Showing the {r.backersReturned} with the most weight.</span>}
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-20">
          <Panel title="Is this why you hold?">
            {held ? (
              <>
                <p className="text-sm text-muted-foreground">Mark it and Nihility tells you the day it ends or reads live again.</p>
                <AdoptButton thesis={t} assetHeld />
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">Add {r.asset?.name ?? "the asset"} to your holdings first.</p>
                {r.asset && (
                  <Button variant="outline" nativeButton={false} render={<Link href={`/dashboard/asset/${r.asset.id}`} />}>
                    Open {r.asset.symbol}
                  </Button>
                )}
              </>
            )}
            <div className="border-t pt-3">
              <ReasonFeedback thesisId={t.id} />
            </div>
          </Panel>

          <Panel title="Where its backers stand">
            <dl className="grid grid-cols-3 gap-3 text-sm">
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">Long</dt>
                <dd className="num text-lg text-long">{stillLong}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">Short</dt>
                <dd className="num text-lg text-short">{stillShort}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-muted-foreground">No position</dt>
                <dd className="num text-lg text-muted-foreground">{r.sideHeld.none}</dd>
              </div>
            </dl>
            <span className="text-xs text-muted-foreground">Of the {r.backersReturned} backers returned. A position is not a reason.</span>
          </Panel>

          <Panel title="The other side">
            {t.debate?.crux && <p className="text-sm">{t.debate.crux}</p>}
            {r.counterparts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No opposing reason is paired with this one today.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {r.counterparts.map((c) => (
                  <li key={c.id} className="flex flex-col gap-1.5 border-t pt-3">
                    <div className="flex flex-wrap gap-2">
                      <SideTag side={c.side} />
                      {c.end ? <EndTag reason={c.end.reason} at={c.end.at} /> : null}
                    </div>
                    <Link href={`/dashboard/reason/${c.id}`} className="text-sm leading-snug font-medium hover:underline hover:underline-offset-4">
                      {c.title}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      <span className="num">{c.backerCount}</span> backers
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  )
}
