import type { Metadata } from "next"

import { traderStats } from "@/lib/centaur/client"

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const s = await traderStats([Number(id)])
    .then((r) => r[0])
    .catch(() => undefined)
  const who = s?.source?.handle ? `@${s.source.handle}` : (s?.source?.displayName ?? "A trader")
  const description = `The reasons ${who} gives for their positions, which were proven wrong, and what they kept holding anyway. From Centaur's record.`
  return {
    title: `${who}'s reasons`,
    description,
    openGraph: { title: `${who}'s reasons, checked`, description },
    twitter: { card: "summary_large_image", title: `${who}'s reasons, checked`, description },
  }
}

export default function TraderLayout({ children }: { children: React.ReactNode }) {
  return children
}
