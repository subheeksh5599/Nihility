import type { Metadata } from "next"

export const metadata: Metadata = { title: "Stop emails · Nihility", robots: { index: false } }

/** A page, not a GET that unsubscribes, so link scanners in mail apps cannot unsubscribe anyone by visiting. */
export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ u?: string; done?: string }> }) {
  const { u, done } = await searchParams
  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-4 px-6">
      <a href="/" className="text-sm font-medium">
        Nihility
      </a>
      {done === "1" ? (
        <>
          <h1 className="text-2xl font-medium tracking-tight">Emails stopped</h1>
          <p className="text-sm text-muted-foreground">Nihility will not email this address again. Telegram alerts, if you have them, carry on.</p>
        </>
      ) : done === "0" ? (
        <>
          <h1 className="text-2xl font-medium tracking-tight">Already stopped</h1>
          <p className="text-sm text-muted-foreground">This link has been used or the address was removed. Nothing more will be sent.</p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-medium tracking-tight">Stop Nihility emails?</h1>
          <p className="text-sm text-muted-foreground">You will stop getting alerts and digests by email. Your holdings and reasons stay.</p>
          <form method="post" action={`/api/email/unsubscribe?u=${encodeURIComponent(u ?? "")}`}>
            <button type="submit" className="h-9 rounded-lg bg-foreground px-4 text-sm font-medium text-background transition-opacity duration-150 hover:opacity-90">
              Stop emails
            </button>
          </form>
        </>
      )}
    </main>
  )
}
