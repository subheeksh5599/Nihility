"use client"

import { Suspense, useEffect, useState } from "react"

import { ArrowRightIcon, AtSignIcon, Loader2Icon } from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

import { ErrorNote, PageHeader } from "@/components/dash/bits"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cachedGet } from "@/lib/client/store"
import type { TraderHitView } from "@/lib/view-types"

// Real accounts Centaur tracks, read 16 Dec 2026; each opens straight to its reasons.
const EXAMPLES = [
  { label: "@PeterLBrandt", id: 1225 },
  { label: "@aleabitoreddit", id: 1907 },
]

function compact(n: number | null) {
  if (n == null) return null
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1_000 ? `${Math.round(n / 1_000)}K` : String(n)
}

function CheckPage() {
  const router = useRouter()
  const params = useSearchParams()
  const [q, setQ] = useState(params.get("q") ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [found, setFound] = useState<TraderHitView[] | null>(null)

  async function run(term: string) {
    if (!term.trim()) return
    setBusy(true)
    setError(null)
    try {
      const r = await cachedGet<{ query: string; results: TraderHitView[] }>(`/api/traders/search?q=${encodeURIComponent(term.trim())}`)
      // one exact handle match goes straight to the account
      const exact = r.results.find((h) => h.handle && h.handle.toLowerCase() === r.query.toLowerCase())
      if (exact) return router.push(`/dashboard/trader/${exact.id}`)
      setFound(r.results)
    } catch (err) {
      setFound(null)
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    const first = params.get("q")
    if (first) void run(first)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <PageHeader
        title="Check an account"
        sentence="Paste a trader's X handle. Nihility shows the reasons they give for their positions, which of those were proven wrong, and whether they kept holding anyway."
      />

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void run(q)
        }}
      >
        <div className="flex gap-2">
          <div className="relative flex-1">
            <AtSignIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="PeterLBrandt, a profile link, or a name"
              aria-label="X handle, profile link or name"
              className="h-11 bg-background pl-9 text-base"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
            />
          </div>
          <Button type="submit" size="lg" className="h-11" disabled={busy || !q.trim()}>
            {busy ? <Loader2Icon className="animate-spin" aria-label="Looking up" /> : <ArrowRightIcon />}
            Check
          </Button>
        </div>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          Try
          {EXAMPLES.map((e) => (
            <Link key={e.id} href={`/dashboard/trader/${e.id}`} className="num rounded-md bg-muted px-2 py-0.5 text-foreground hover:underline hover:underline-offset-4">
              {e.label}
            </Link>
          ))}
        </p>
      </form>

      {error && <ErrorNote message={error} />}

      {found && (
        <ul className="flex flex-col divide-y overflow-hidden rounded-lg border bg-card" aria-label="Accounts found">
          {found.length === 0 && (
            <li className="px-4 py-3 text-sm text-muted-foreground">
              Centaur does not track “{q.trim()}”. It follows a few hundred traders who post positions on X and Telegram.
            </li>
          )}
          {found.map((h) => (
            <li key={h.id}>
              <Link href={`/dashboard/trader/${h.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50">
                {h.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={h.avatarUrl} alt="" width={36} height={36} className="size-9 shrink-0 rounded-full bg-muted object-cover" loading="lazy" />
                ) : (
                  <span className="size-9 shrink-0 rounded-full bg-muted" />
                )}
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{h.name}</span>
                  <span className="num truncate text-xs text-muted-foreground">
                    {h.handle ? `@${h.handle}` : h.platform ?? ""}
                    {compact(h.audience) ? `, ${compact(h.audience)} followers` : ""}
                  </span>
                </div>
                <ArrowRightIcon className="size-4 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export default function Page() {
  return (
    <Suspense>
      <CheckPage />
    </Suspense>
  )
}
