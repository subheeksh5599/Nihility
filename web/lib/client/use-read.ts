"use client"

import { useEffect, useState } from "react"

import { cachedGet } from "./store"

export type Load<T> = { state: "loading" } | { state: "error"; message: string; code?: string } | { state: "ready"; data: T }

/** Read a GET route once per session (cached), with a plain error message on failure. */
export function useRead<T>(path: string | null): Load<T> {
  const [result, setResult] = useState<{ path: string | null; load: Load<T> }>({ path, load: { state: "loading" } })
  useEffect(() => {
    if (!path) return
    let alive = true
    cachedGet<T>(path).then(
      (data) => alive && setResult({ path, load: { state: "ready", data } }),
      (err: Error & { code?: string }) => alive && setResult({ path, load: { state: "error", message: err.message, code: err.code } })
    )
    return () => {
      alive = false
    }
  }, [path])
  return result.path === path ? result.load : { state: "loading" }
}
