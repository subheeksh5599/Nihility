import "server-only"

import { readFileSync } from "node:fs"
import path from "node:path"
import { marked } from "marked"

export const DOCS = [
  { slug: "pitch", title: "Pitch", file: "pitch.md" },
  { slug: "design", title: "Design", file: "design.md" },
  { slug: "evidence", title: "Evidence", file: "evidence.md" },
  { slug: "backtest", title: "Backtest", file: "backtest.md" },
  { slug: "build", title: "Build plan", file: "build.md" },
  { slug: "checks", title: "Day-one checks", file: "checks.md" },
  { slug: "readme", title: "Overview", file: "readme.md" },
  { slug: "license", title: "License", file: "license.md" },
] as const

export type DocSlug = (typeof DOCS)[number]["slug"]

const REPO = "https://github.com/subheeksh5599/Nihility/blob/main/"

/** Map a repo-relative markdown link to its page on this site; anything else stays a repo link. */
const LINK_MAP: Record<string, string> = {
  "README.md": "/docs/readme",
  "docs/PITCH.md": "/docs/pitch",
  "docs/DESIGN.md": "/docs/design",
  "docs/EVIDENCE.md": "/docs/evidence",
  "docs/BACKTEST.md": "/docs/backtest",
  "docs/BUILD.md": "/docs/build",
  "experiments/README.md": "/docs/checks",
  LICENSE: "/docs/license",
}

function rewriteHref(href: string, docDir: string): string {
  if (/^(https?:|mailto:|#)/.test(href)) return href
  const [file, hash] = href.split("#")
  const repoPath = path.posix.normalize(path.posix.join(docDir, file)).replace(/^\.\//, "")
  const mapped = LINK_MAP[repoPath]
  if (mapped) return mapped + (hash ? `#${hash}` : "")
  return REPO + repoPath + (hash ? `#${hash}` : "")
}

const DIR_OF: Record<string, string> = { readme: "", license: "", pitch: "docs", design: "docs", evidence: "docs", build: "docs", checks: "experiments" }

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
}

export function renderDoc(slug: DocSlug): { title: string; html: string } {
  const doc = DOCS.find((d) => d.slug === slug)!
  let md = readFileSync(path.join(process.cwd(), "content", doc.file), "utf8")
  if (slug === "license") md = "# License\n\n```text\n" + md + "\n```\n"
  // the README's centred badge block reads as clutter on a page; the site has its own header
  md = md.replace(/^<div align="center">[\s\S]*?<\/div>\s*/m, "")
  const renderer = new marked.Renderer()
  const dir = DIR_OF[slug] ?? ""
  renderer.link = ({ href, text }) => {
    const to = rewriteHref(href, dir)
    const ext = /^https?:/.test(to)
    return `<a href="${to}"${ext ? ' target="_blank" rel="noreferrer noopener"' : ""}>${text}</a>`
  }
  renderer.heading = ({ text, depth }) => `<h${depth} id="${slugify(text)}">${marked.parseInline(text)}</h${depth}>`
  renderer.image = () => ""
  const html = marked.parse(md, { renderer, async: false }) as string
  const title = md.match(/^#\s+(.+)$/m)?.[1]?.replace(/^Nihility:\s*/i, "") ?? doc.title
  return { title, html }
}
