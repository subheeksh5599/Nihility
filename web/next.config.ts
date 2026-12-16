import { fileURLToPath } from "node:url"
import type { NextConfig } from "next"

const root = fileURLToPath(new URL(".", import.meta.url))

const config: NextConfig = {
  // The landing is static HTML in public/; "/" serves it as is.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/index.html" }], afterFiles: [], fallback: [] }
  },
  poweredByHeader: false,
  turbopack: { root },
  outputFileTracingRoot: root,
  images: { unoptimized: true },
  // files read at runtime with fs: share-card fonts and the synced documents
  outputFileTracingIncludes: {
    "/dashboard/reason/[id]/opengraph-image": ["./og/**"],
    "/dashboard/trader/[id]/opengraph-image": ["./og/**"],
    "/docs/[slug]": ["./content/**"],
  },
}

export default config
