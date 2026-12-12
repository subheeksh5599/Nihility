"use client"

import Link from "next/link"
import { useState } from "react"

import { AssetLogo, EndTag, ErrorNote, PageHeader, Rows, SideTag, Tag } from "@/components/dash/bits"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useRead } from "@/lib/client/use-read"
import { formatDay, horizonLabel } from "@/lib/rules"
import type { ExploreRow } from "@/lib/view-types"

const CLASSES = [
  { value: "", label: "Everything" },
  { value: "stocks", label: "Stocks" },
  { value: "crypto", label: "Crypto" },
  { value: "indices", label: "Indices" },
  { value: "commodities", label: "Commodities" },
]

export default function ExplorePage() {
  const [state, setState] = useState<"live" | "ended">("live")
  const [cls, setCls] = useState("")
  const rows = useRead<ExploreRow[]>(`/api/explore?state=${state}${cls ? `&class=${cls}` : ""}`)

  return (
    <>
      <PageHeader title="Explore" sentence="The reasons carrying the most weight across every market today, and the ones that ended lately. Open any to follow it." />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={state} onValueChange={(v) => setState(v as "live" | "ended")}>
          <TabsList>
            <TabsTrigger value="live">Top live</TabsTrigger>
            <TabsTrigger value="ended">Ended lately</TabsTrigger>
          </TabsList>
        </Tabs>
        <Tabs value={cls} onValueChange={(v) => setCls(String(v))} className="max-w-full overflow-x-auto">
          <TabsList>
            {CLASSES.map((c) => (
              <TabsTrigger key={c.value || "all"} value={c.value}>
                {c.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      {rows.state === "loading" && <Rows n={4} />}
      {rows.state === "error" && <ErrorNote message={rows.message} />}
      {rows.state === "ready" &&
        (rows.data.length === 0 ? (
          <p className="rounded-xl border bg-card px-5 py-8 text-sm text-muted-foreground">Nothing here today.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {rows.data.map((t) => (
              <li key={t.id} className="flex min-w-0 gap-4 rounded-xl border bg-card p-4">
                {t.asset ? <AssetLogo src={t.asset.logoUrl} symbol={t.asset.symbol} /> : null}
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    {t.asset && (
                      <Link href={`/dashboard/asset/${t.asset.id}`} className="font-medium hover:underline hover:underline-offset-4">
                        {t.asset.name}
                      </Link>
                    )}
                    <SideTag side={t.side} />
                    {t.end ? <EndTag reason={t.end.reason} at={t.end.at} /> : <Tag>{horizonLabel(t.horizon)}</Tag>}
                  </div>
                  <Link href={`/dashboard/reason/${t.id}`} className="leading-snug font-medium hover:underline hover:underline-offset-4">
                    {t.title}
                  </Link>
                  <span className="text-xs text-muted-foreground">
                    <span className="num text-foreground">{t.backerCount}</span> backers{t.end ? "" : `, first voiced ${formatDay(t.firstVoicedAt)}`}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ))}
    </>
  )
}
