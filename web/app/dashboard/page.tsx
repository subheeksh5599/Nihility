"use client"

import { ClipboardPasteIcon, Loader2Icon, PencilLineIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"

import { AssetLogo, EndTag, ErrorNote, PageHeader, Panel, Rows, SideTag, Tag } from "@/components/dash/bits"
import { AlertPreview } from "@/components/dash/alert-preview"
import { MissingReason } from "@/components/dash/feedback"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { api, READ_ONLY, useNihility } from "@/lib/client/store"
import { useRead } from "@/lib/client/use-read"
import { formatDay, horizonLabel, rankReasons } from "@/lib/rules"
import type { ReasonView, AssetView } from "@/lib/view-types"

interface Found {
  id: number
  name: string
  symbol: string
  logoUrl: string | null
  assetClass: string | null
  via: string | null
}

const NONE: never[] = []
const SUGGESTED = ["BTC", "NVDA", "Gold", "S&P 500", "ETH", "TSLA"]

function AddHolding() {
  const [q, setQ] = useState("")
  const [found, setFound] = useState<Found[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)
  const holdings = useNihility((s) => s.profile?.holdings) ?? NONE
  const addHolding = useNihility((s) => s.addHolding)
  const busy = useNihility((s) => s.busy)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    const term = q.trim()
    if (!term) {
      setFound(null)
      setError(null)
      return
    }
    timer.current = setTimeout(async () => {
      setSearching(true)
      try {
        setFound(await api<Found[]>(`/api/assets/search?q=${encodeURIComponent(term)}`))
        setError(null)
      } catch (err) {
        setError((err as Error).message)
      } finally {
        setSearching(false)
      }
    }, 300)
  }, [q])

  async function add(a: Found) {
    try {
      await addHolding(a.id)
      setQ("")
      toast.add({ title: `${a.name} added`, description: "Pick the reason that is yours on its page.", type: "success" })
    } catch (err) {
      toast.add({ title: "Not added", description: (err as Error).message, type: "error" })
    }
  }

  async function quick(term: string) {
    try {
      const list = await api<Found[]>(`/api/assets/search?q=${encodeURIComponent(term)}`)
      const pick = list.find((a) => a.symbol.toLowerCase() === term.toLowerCase() || a.name.toLowerCase() === term.toLowerCase()) ?? list[0]
      if (!pick) throw new Error(`Nothing found for ${term}`)
      await add(pick)
    } catch (err) {
      toast.add({ title: "Not added", description: (err as Error).message, type: "error" })
    }
  }

  const held = new Set(holdings.map((h) => h.assetId))
  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="A ticker or a name"
          aria-label="Add a holding"
          className="h-11 bg-background pl-9 text-base"
          autoComplete="off"
        />
        {searching && <Loader2Icon className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-label="Searching" />}
      </div>
      {error && <ErrorNote message={error} />}
      {found && (
        <ul className="flex flex-col divide-y overflow-hidden rounded-lg border bg-card" aria-label="Search results">
          {found.length === 0 && <li className="px-4 py-3 text-sm text-muted-foreground">Nothing found for “{q.trim()}”</li>}
          {found.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-4 py-2.5">
              <AssetLogo src={a.logoUrl} symbol={a.symbol} />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{a.name}</span>
                <span className="num text-xs text-muted-foreground">
                  {a.via ? `${a.via} tracks this` : `${a.symbol}${a.assetClass ? `, ${a.assetClass}` : ""}`}
                </span>
              </div>
              {held.has(a.id) ? (
                <span className="text-sm text-muted-foreground">Added</span>
              ) : (
                <Button size="sm" variant="outline" onClick={() => add(a)} disabled={Boolean(busy[`h:${a.id}`])}>
                  <PlusIcon />
                  Add
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!found && holdings.length === 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Or start with</span>
          {SUGGESTED.map((s) => (
            <Button key={s} size="sm" variant="secondary" onClick={() => quick(s)}>
              {s}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

function ImportHoldings() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const importHoldings = useNihility((s) => s.importHoldings)
  if (!open) {
    return (
      <Button variant="ghost" size="sm" className="w-fit" onClick={() => setOpen(true)}>
        <ClipboardPasteIcon />
        Paste a list or a broker CSV
      </Button>
    )
  }
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          const r = await importHoldings(text)
          toast.add({
            title: r.added.length ? `Added ${r.added.join(", ")}` : "Nothing new added",
            description: [r.viaFund.length ? `Read ${r.viaFund.join(", ")}` : "", r.unmatched.length ? `Not found: ${r.unmatched.join(", ")}` : "", r.skipped ?? ""].filter(Boolean).join(". ") || undefined,
            type: r.added.length ? "success" : "info",
          })
          setText("")
          setOpen(false)
        } catch (err) {
          toast.add({ title: "Not imported", description: (err as Error).message, type: "error" })
        } finally {
          setBusy(false)
        }
      }}
    >
      <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder={"BTC, NVDA, VOO\nor paste a CSV with a Symbol column"} aria-label="Tickers to import" className="bg-background" />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || !text.trim()}>
          {busy && <Loader2Icon className="animate-spin" />}
          Import
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function OwnNote({ assetId }: { assetId: number }) {
  const note = useNihility((s) => s.profile?.notes.find((n) => n.assetId === assetId))
  const save = useNihility((s) => s.saveNote)
  const busy = useNihility((s) => Boolean(s.busy[`n:${assetId}`]))
  const [editing, setEditing] = useState(false)
  const [body, setBody] = useState("")
  const [reviewOn, setReviewOn] = useState("")
  const open = () => {
    setBody(note?.body ?? "")
    setReviewOn(note?.reviewOn ?? "")
    setEditing(true)
  }
  if (!editing) {
    return note ? (
      <button type="button" onClick={open} className="flex flex-col gap-1 rounded-lg border border-dashed p-3 text-left transition-colors duration-150 hover:bg-muted/60">
        <span className="text-xs text-muted-foreground">In your words{note.reviewOn ? `, look again ${formatDay(note.reviewOn)}` : ""}</span>
        <span className="text-sm whitespace-pre-line">{note.body}</span>
      </button>
    ) : (
      <Button variant="ghost" size="sm" className="w-fit text-muted-foreground" onClick={open}>
        <PencilLineIcon />
        Your own reason, in your words
      </Button>
    )
  }
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        try {
          await save(assetId, body, reviewOn || null)
          setEditing(false)
        } catch (err) {
          toast.add({ title: "Not saved", description: (err as Error).message, type: "error" })
        }
      }}
    >
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={2000} placeholder="Why you hold it, and what would make you sell" aria-label="Your own reason" className="bg-background" />
      <label className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        Remind me to look again on
        <Input type="date" value={reviewOn} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setReviewOn(e.target.value)} className="h-8 w-auto bg-background" />
      </label>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy && <Loader2Icon className="animate-spin" />}
          Save
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
          Cancel
        </Button>
        {note && (
          <Button type="button" size="sm" variant="ghost" className="ms-auto text-muted-foreground" disabled={busy} onClick={() => save(assetId, "", null).then(() => setEditing(false))}>
            Delete
          </Button>
        )}
      </div>
    </form>
  )
}

function StillHolding({ thesisId }: { thesisId: number }) {
  const r = useRead<ReasonView>(`/api/reasons/${thesisId}`)
  if (r.state !== "ready") return null
  const { thesis, sideHeld, backersTotal } = r.data
  if (thesis.side !== "long" && thesis.side !== "short") return null
  const on = sideHeld[thesis.side]
  const seen = sideHeld.long + sideHeld.short + sideHeld.none
  const share = seen ? on / seen : 0
  return (
    <span className={`text-xs ${share < 0.5 ? "text-short" : "text-muted-foreground"}`}>
      <span className="num">{on}</span> of <span className="num">{seen}</span> backers{backersTotal > seen ? " shown" : ""} still hold {thesis.side}
      {share < 0.5 ? ", fewer than half" : ""}
    </span>
  )
}

function HoldingRow({ h }: { h: { assetId: number; symbol: string; name: string; logoUrl: string | null } }) {
  const view = useRead<AssetView>(`/api/assets/${h.assetId}`)
  const adoptions = useNihility((s) => s.profile?.adoptions)
  const mine = adoptions?.filter((a) => a.assetId === h.assetId) ?? []
  const remove = useNihility((s) => s.removeHolding)
  const busy = useNihility((s) => Boolean(s.busy[`h:${h.assetId}`]))
  const top = view.state === "ready" ? (rankReasons(view.data.live).find((t) => t.kind === "standard") ?? null) : null
  const endedRecent = view.state === "ready" ? view.data.ended.length : null

  return (
    <article className="flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-5">
      <div className="flex items-center gap-3">
        <AssetLogo src={h.logoUrl} symbol={h.symbol} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Link href={`/dashboard/asset/${h.assetId}`} className="truncate text-base font-medium hover:underline hover:underline-offset-4">
            {h.name}
          </Link>
          <span className="num text-xs text-muted-foreground">{h.symbol}</span>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Remove ${h.name}`}
          disabled={busy}
          onClick={async () => {
            try {
              await remove(h.assetId)
            } catch (err) {
              toast.add({ title: "Not removed", description: (err as Error).message, type: "error" })
            }
          }}
        >
          <XIcon />
        </Button>
      </div>

      <OwnNote assetId={h.assetId} />

      {view.state === "loading" && <div className="h-16 animate-pulse rounded-lg bg-muted motion-reduce:animate-none" aria-label="Loading reasons" />}
      {view.state === "error" && <ErrorNote message={view.message} />}

      {mine.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg bg-signal-soft p-3">
          <span className="text-xs font-medium text-signal">Your reason{mine.length > 1 ? "s" : ""}</span>
          {mine.map((a) => (
            <div key={a.thesisId} className="flex flex-wrap items-center justify-between gap-2">
              <Link href={`/dashboard/reason/${a.thesisId}`} className="min-w-0 text-sm font-medium hover:underline hover:underline-offset-4">
                {a.title}
              </Link>
              {a.lastState === "ended" ? <EndTag reason={a.lastReason} at={a.lastEndAt} /> : <Tag>Live</Tag>}
              {a.lastState !== "ended" && (
                <div className="basis-full">
                  <StillHolding thesisId={a.thesisId} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {view.state === "ready" && (
        <>
          {top ? (
            <div className="flex flex-col gap-2">
              <span className="text-xs text-muted-foreground">Top live reason</span>
              <Link href={`/dashboard/reason/${top.id}`} className="text-sm leading-snug font-medium hover:underline hover:underline-offset-4">
                {top.title}
              </Link>
              <div className="flex flex-wrap items-center gap-2">
                <SideTag side={top.side} />
                <Tag>{horizonLabel(top.horizon)}</Tag>
                <span className="text-xs text-muted-foreground">
                  <span className="num text-foreground">{top.backerCount}</span> backers
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <p className="text-sm text-muted-foreground">No live reasons on this holding today</p>
              <MissingReason assetId={h.assetId} />
            </div>
          )}
          <div className="flex items-center justify-between gap-3 border-t pt-3 text-sm">
            <span className="text-muted-foreground">
              <span className="num text-foreground">{view.data.live.length}</span> live, <span className="num text-foreground">{endedRecent}</span> ended in 30 days
            </span>
            <Button size="sm" variant={mine.length ? "ghost" : "default"} nativeButton={false} render={<Link href={`/dashboard/asset/${h.assetId}`} />}>
              {mine.length ? "All reasons" : "Pick your reason"}
            </Button>
          </div>
        </>
      )}
    </article>
  )
}

function Figure({ label, value, note, plain }: { label: string; value: React.ReactNode; note?: string; plain?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border bg-card px-5 py-4">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={plain ? "pt-1 text-lg font-medium" : "num text-3xl tracking-tight"}>{value}</span>
      {note && <span className="text-xs text-muted-foreground">{note}</span>}
    </div>
  )
}

export default function HoldingsPage() {
  const profile = useNihility((s) => s.profile)
  const loading = useNihility((s) => s.loading)
  const error = useNihility((s) => s.error)
  const adoptions = profile?.adoptions ?? []
  const endedMine = adoptions.filter((a) => a.lastState === "ended").length

  return (
    <>
      <PageHeader title="Holdings" sentence="Add what you own, then pick the reason that is yours. Nihility follows that reason and tells you the day it ends." />
      {error &&
        (error === READ_ONLY ? (
          <p className="rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground">{error}</p>
        ) : (
          <ErrorNote message={error} />
        ))}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Figure label="Holdings" value={profile ? profile.holdings.length : "–"} />
        <Figure label="Reasons you hold" value={profile ? adoptions.length : "–"} />
        <Figure label="Your reasons that ended" value={profile ? endedMine : "–"} note={endedMine ? "Open Ended for why" : undefined} />
        <Figure label="Telegram" value={profile ? (profile.telegram.linked ? "Connected" : "Not connected") : "–"} plain note={profile && !profile.telegram.linked ? "Connect it on Alerts" : undefined} />
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Add a holding">
            <AddHolding />
            <ImportHoldings />
          </Panel>
          {loading && <Rows n={2} />}
          {profile && profile.holdings.length > 0 && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {profile.holdings.map((h) => (
                <HoldingRow key={h.assetId} h={h} />
              ))}
            </div>
          )}
        </div>
        <Panel title="Your reasons" className="lg:sticky lg:top-20 lg:max-h-[calc(100svh-6rem)] lg:overflow-y-auto lg:overscroll-contain">
          {adoptions.length === 0 ? (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">None yet. Open a holding and press “This is why I hold” on the reason that matches yours.</p>
              <AlertPreview />
            </div>
          ) : (
            <ul className="flex flex-col gap-4">
              {adoptions.map((a) => (
                <li key={a.thesisId} className="flex flex-col gap-1.5">
                  <Link href={`/dashboard/reason/${a.thesisId}`} className="text-sm leading-snug font-medium hover:underline hover:underline-offset-4">
                    {a.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-2">
                    <SideTag side={a.side} />
                    {a.lastState === "ended" ? <EndTag reason={a.lastReason} at={a.lastEndAt} /> : <Tag>Live</Tag>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}
