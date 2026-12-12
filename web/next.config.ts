import type { NextConfig } from "next"

const config: NextConfig = {
  // The landing is static HTML in public/; "/" serves it as is.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/index.html" }], afterFiles: [], fallback: [] }
  },
  poweredByHeader: false,
  images: { unoptimized: true },
}

export default config
