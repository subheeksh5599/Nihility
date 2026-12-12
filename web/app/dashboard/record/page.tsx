"use client"

import Link from "next/link"

import { EndTag, ErrorNote, PageHeader, Panel, Rows, SideTag, Tag } from "@/components/dash/bits"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useRead } from "@/lib/client/use-read"
import { formatDay } from "@/lib/rules"
import type { RecordRow } from "@/lib/view-types"

export default function RecordPage() {
  const rows = useRead<RecordRow[]>("/api/record")
  return (
    <>
      <PageHeader title="Record" sentence="Every reason end and reopen Nihility has seen, newest first, kept even when a reason later reads live again." />
      {rows.state === "loading" && <Rows n={2} />}
      {rows.state === "error" && <ErrorNote message={rows.message} />}
      {rows.state === "ready" &&
        (rows.data.length === 0 ? (
          <Panel>
            <p className="text-sm text-muted-foreground">Nothing recorded yet. Entries appear when Centaur sends an end notice or the daily re-read finds a followed reason changed.</p>
          </Panel>
        ) : (
          <Panel>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reason</TableHead>
                    <TableHead>What happened</TableHead>
                    <TableHead className="text-right">Backers</TableHead>
                    <TableHead className="text-right">Followed by</TableHead>
                    <TableHead className="text-right">Seen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.data.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="max-w-[420px] whitespace-normal">
                        <div className="flex flex-col gap-1.5">
                          {r.thesisId ? (
                            <Link href={`/dashboard/reason/${r.thesisId}`} className="leading-snug font-medium hover:underline hover:underline-offset-4">
                              {r.title}
                            </Link>
                          ) : (
                            <span>{r.title}</span>
                          )}
                          {r.side && <SideTag side={r.side} className="w-fit" />}
                        </div>
                      </TableCell>
                      <TableCell>{r.kind === "reopened" ? <Tag>Read live again</Tag> : <EndTag reason={r.endReason} at={r.endAt} />}</TableCell>
                      <TableCell className="num text-right">{r.backerCount ?? "–"}</TableCell>
                      <TableCell className="num text-right">{r.adoptedBy}</TableCell>
                      <TableCell className="num text-right text-muted-foreground">{formatDay(r.receivedAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Panel>
        ))}
    </>
  )
}
