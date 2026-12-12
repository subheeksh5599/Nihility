import type { Metadata } from "next"

import { thesisDetail } from "@/lib/centaur/client"
import { endLabel, formatDay } from "@/lib/rules"

import { ReasonView } from "./reason-view"

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  if (!/^\d{1,9}$/.test(id)) return { title: "Reason" }
  try {
    const t = (await thesisDetail(Number(id), 1)).thesis
    const state = t.end ? `${endLabel(t.end.reason)} as of ${formatDay(t.end.at)}` : `Live, ${t.backerCount} traders back it`
    const description = `${state}. Proven wrong if: ${t.wrongIf}`
    return {
      title: t.title,
      description,
      openGraph: { title: t.title, description, type: "article" },
      twitter: { card: "summary_large_image", title: t.title, description },
    }
  } catch {
    return { title: "Reason" }
  }
}

export default function ReasonPage() {
  return <ReasonView />
}
