import type { Metadata, Viewport } from "next"

export const metadata: Metadata = {
  title: { default: "Nihility", template: "%s · Nihility" },
  description: "Type what you own. Nihility shows the reasons traders with real money in give for holding it, and tells you the day yours is proven wrong.",
}

export const viewport: Viewport = { themeColor: "#ffffff" }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
