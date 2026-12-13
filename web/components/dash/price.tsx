import type { PriceView } from "@/lib/view-types"

export function money(v: number | null, quote: string | null) {
  if (v == null) return "–"
  const digits = v >= 1000 ? 0 : v >= 1 ? 2 : 4
  const n = v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return quote === "USD" || quote === "USDT" || quote === "USDC" ? `$${n}` : `${n}${quote ? ` ${quote}` : ""}`
}

export function pctSigned(v: number | null) {
  if (v == null) return "–"
  if (Math.abs(v) < 0.05) return "0.0%"
  return `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(1)}%`
}

/** Current price, and where each side got in and stands, from traders' open positions. */
export function PricePanel({ price }: { price: PriceView }) {
  const row = (label: string, s: PriceView["long"], tone: string) => (
    <div className="flex flex-col gap-0.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="num text-lg">{money(s.avgEntry, price.quote)}</span>
      <span className={`num text-xs ${tone}`}>
        {pctSigned(s.avgReturn)} on {s.positions} position{s.positions === 1 ? "" : "s"}
      </span>
    </div>
  )
  return (
    <section className="grid grid-cols-1 gap-4 rounded-xl border bg-card p-5 sm:grid-cols-3" aria-label="Price">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm text-muted-foreground">Price now</span>
        <span className="num text-2xl tracking-tight">{money(price.current, price.quote)}</span>
        <span className="text-xs text-muted-foreground">Mark on traders' open positions</span>
      </div>
      {row("Longs got in at, on average", price.long, "text-long")}
      {row("Shorts got in at, on average", price.short, "text-short")}
    </section>
  )
}
