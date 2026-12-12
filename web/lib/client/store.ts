"use client"

import { create } from "zustand"

import type { ApiError, ProfileView, StatusView } from "@/lib/view-types"

const KEY = "nihility-key"

export class ApiFail extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message)
  }
}

export async function api<T>(path: string, init: RequestInit & { key?: string | null } = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.key) headers.set("x-nihility-key", init.key)
  if (init.body) headers.set("content-type", "application/json")
  let res: Response
  try {
    res = await fetch(path, { ...init, headers })
  } catch {
    throw new ApiFail(0, "OFFLINE", "Could not reach the Nihility server. Check the connection and try again.")
  }
  const body = (await res.json().catch(() => null)) as T | ApiError | null
  if (!res.ok) {
    const e = body as ApiError | null
    throw new ApiFail(res.status, e?.code ?? "HTTP", e?.error ?? `The server answered ${res.status}`)
  }
  return body as T
}

interface State {
  key: string | null
  profile: ProfileView | null
  status: StatusView | null
  loading: boolean
  error: string | null
  busy: Record<string, boolean>
  init: () => Promise<void>
  refresh: () => Promise<void>
  addHolding: (assetId: number) => Promise<void>
  removeHolding: (assetId: number) => Promise<void>
  importHoldings: (text: string) => Promise<{ added: string[]; unmatched: string[]; skipped: string | null }>
  adopt: (thesisId: number) => Promise<void>
  unadopt: (thesisId: number) => Promise<void>
  telegramLink: () => Promise<string>
  telegramUnlink: () => Promise<void>
  telegramTest: () => Promise<void>
  restoreKey: (key: string) => Promise<void>
}

let started = false

export const useNihility = create<State>((set, get) => {
  async function withBusy(id: string, fn: () => Promise<void>) {
    set((s) => ({ busy: { ...s.busy, [id]: true } }))
    try {
      await fn()
    } finally {
      set((s) => {
        const busy = { ...s.busy }
        delete busy[id]
        return { busy }
      })
    }
  }

  return {
    key: null,
    profile: null,
    status: null,
    loading: true,
    error: null,
    busy: {},

    async init() {
      if (started) return
      started = true
      api<StatusView>("/api/status")
        .then((status) => set({ status }))
        .catch(() => set({ status: null }))
      try {
        let key = localStorage.getItem(KEY)
        if (!key) {
          key = (await api<{ key: string }>("/api/me", { method: "POST" })).key
          localStorage.setItem(KEY, key)
        }
        set({ key })
        await get().refresh()
      } catch (err) {
        set({ error: (err as Error).message, loading: false })
      }
    },

    async refresh() {
      const key = get().key
      if (!key) return
      try {
        const profile = await api<ProfileView>("/api/me", { key })
        set({ profile, loading: false, error: null })
      } catch (err) {
        set({ error: (err as Error).message, loading: false })
      }
    },

    addHolding: (assetId) =>
      withBusy(`h:${assetId}`, async () => {
        const profile = await api<ProfileView>("/api/me/holdings", { method: "POST", key: get().key, body: JSON.stringify({ assetId }) })
        set({ profile })
      }),

    async importHoldings(text) {
      const r = await api<{ profile: ProfileView; added: string[]; unmatched: string[]; skipped: string | null }>("/api/me/holdings/import", {
        method: "POST",
        key: get().key,
        body: JSON.stringify({ text }),
      })
      set({ profile: r.profile })
      return r
    },

    removeHolding: (assetId) =>
      withBusy(`h:${assetId}`, async () => {
        const profile = await api<ProfileView>(`/api/me/holdings?assetId=${assetId}`, { method: "DELETE", key: get().key })
        set({ profile })
      }),

    adopt: (thesisId) =>
      withBusy(`a:${thesisId}`, async () => {
        const profile = await api<ProfileView>("/api/me/adoptions", { method: "POST", key: get().key, body: JSON.stringify({ thesisId }) })
        set({ profile })
      }),

    unadopt: (thesisId) =>
      withBusy(`a:${thesisId}`, async () => {
        const profile = await api<ProfileView>(`/api/me/adoptions?thesisId=${thesisId}`, { method: "DELETE", key: get().key })
        set({ profile })
      }),

    async telegramLink() {
      const r = await api<{ url: string }>("/api/me/telegram", { method: "POST", key: get().key })
      return r.url
    },

    telegramUnlink: () =>
      withBusy("tg", async () => {
        const profile = await api<ProfileView>("/api/me/telegram", { method: "DELETE", key: get().key })
        set({ profile })
      }),

    telegramTest: () =>
      withBusy("tgtest", async () => {
        await api("/api/me/telegram/test", { method: "POST", key: get().key })
      }),

    async restoreKey(key: string) {
      const trimmed = key.trim()
      if (!/^[A-Za-z0-9_-]{43}$/.test(trimmed)) throw new ApiFail(422, "BAD_KEY", "That is not a Nihility key: it is 43 letters, digits, - and _")
      const profile = await api<ProfileView>("/api/me", { key: trimmed })
      localStorage.setItem(KEY, trimmed)
      set({ key: trimmed, profile })
    },
  }
})

/** Small read cache for GET routes, shared across pages for the session. */
const cache = new Map<string, Promise<unknown>>()
export function cachedGet<T>(path: string): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined
  if (!p) {
    p = api<T>(path)
    cache.set(path, p)
    p.catch(() => cache.delete(path))
  }
  return p
}
