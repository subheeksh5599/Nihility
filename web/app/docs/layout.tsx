import "../dashboard.css"

import Link from "next/link"

import { Mark } from "@/components/dash/mark"
import { DOCS } from "@/lib/docs"

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-page">
      <header className="sticky top-0 z-30 border-b bg-background">
        <div className="mx-auto flex h-14 max-w-[1120px] items-center gap-6 px-4 md:px-6">
          <a href="/" className="flex items-center gap-2 font-medium" aria-label="Nihility home page">
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Mark className="h-6 w-auto" />
            </span>
            Nihility
          </a>
          <Link href="/dashboard" className="ms-auto inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/85">
            Open app
          </Link>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1120px] grid-cols-1 gap-8 px-4 py-8 md:grid-cols-[180px_minmax(0,1fr)] md:px-6">
        <nav aria-label="Documents" className="flex flex-row flex-wrap gap-1 md:sticky md:top-20 md:flex-col md:self-start">
          {DOCS.map((d) => (
            <Link key={d.slug} href={`/docs/${d.slug}`} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              {d.title}
            </Link>
          ))}
        </nav>
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  )
}
