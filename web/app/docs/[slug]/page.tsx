import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { DOCS, renderDoc, type DocSlug } from "@/lib/docs"

export const dynamicParams = false

export function generateStaticParams() {
  return DOCS.map((d) => ({ slug: d.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const doc = DOCS.find((d) => d.slug === slug)
  return { title: doc?.title ?? "Docs" }
}

export default async function DocPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!DOCS.some((d) => d.slug === slug)) notFound()
  const { html } = renderDoc(slug as DocSlug)
  return <article className="doc rounded-xl border bg-card px-5 py-6 md:px-10 md:py-10" dangerouslySetInnerHTML={{ __html: html }} />
}
