import "server-only"

import { createHash, randomBytes } from "node:crypto"
import { neon, type NeonQueryFunction } from "@neondatabase/serverless"

let client: NeonQueryFunction<false, false> | null = null

export class NoDatabase extends Error {
  constructor() {
    super("DATABASE_URL is not set on this server")
  }
}

export function db(): NeonQueryFunction<false, false> {
  if (client) return client
  const url = process.env.DATABASE_URL
  if (!url) throw new NoDatabase()
  client = neon(url)
  return client
}

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL)
}

/** The visitor's key is a random 32-byte secret kept in their browser; the server stores only its hash. */
export function newKey(): string {
  return randomBytes(32).toString("base64url")
}

export function profileIdFor(key: string): string {
  return createHash("sha256").update(key).digest("hex")
}

export function isKeyShaped(key: string | null | undefined): key is string {
  return typeof key === "string" && /^[A-Za-z0-9_-]{43}$/.test(key)
}
