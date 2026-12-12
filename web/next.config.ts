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
}

export default config
