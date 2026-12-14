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
  // a body cut off mid-read (a reload or a dropped connection) is a failure, never an empty answer
  if (body === null) throw new ApiFail(res.status, "CUT_OFF", "The answer was cut off. Try again.")
  return body as T
}

interface State {
  key: string | null
  profile: ProfileView | null
  status: StatusView | null
  loading: boolean
  error: string | null
  busy: Record<string, boolean>
  /** feedback targets (thesis:<id>, asset:<id>) Centaur has recorded from this holder today */
  feedbackSent: Record<string, true>
  init: () => Promise<void>
  refresh: () => Promise<void>
  addHolding: (assetId: number) => Promise<void>
  removeHolding: (assetId: number) => Promise<void>
  importHoldings: (text: string) => Promise<{ added: string[]; unmatched: string[]; viaFund: string[]; skipped: string | null }>
  adopt: (thesisId: number) => Promise<void>
  unadopt: (thesisId: number) => Promise<void>
  telegramLink: () => Promise<string>
  telegramUnlink: () => Promise<void>
  telegramTest: () => Promise<void>
  saveSettings: (patch: Partial<ProfileView["settings"]>) => Promise<void>
  saveNote: (assetId: number, body: string, reviewOn: string | null) => Promise<void>
  follow: (traderId: number) => Promise<void>
  unfollow: (traderId: number) => Promise<void>
  exportData: () => Promise<void>
  setEmail: (email: string) => Promise<void>
  removeEmail: () => Promise<void>
  emailTest: () => Promise<void>
  deleteAll: () => Promise<void>
  restoreKey: (key: string) => Promise<void>
  feedback: (f: { thesisId: number } | { assetId: number }, rating: "up" | "down", category?: string) => Promise<void>
}

/** Shown when this copy runs without a database: every read works, nothing can be saved. */
export const READ_ONLY = "This copy runs without a database, so it is read-only: every reason, asset and trader page works, but holdings cannot be saved. Set DATABASE_URL to save them (README, Run it yourself)."

let started = false
let ready: Promise<void> | null = null
let settingsChain: Promise<void> = Promise.resolve()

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

  /** The visitor key, waiting for the first-visit key request if it is still in flight. */
  async function keyReady(): Promise<string | null> {
    if (!get().key) {
      if (!ready) void get().init()
      await ready
    }
    return get().key
  }

  return {
    key: null,
    profile: null,
    status: null,
    loading: true,
    error: null,
    busy: {},
    feedbackSent: {},

    init() {
      if (started) return ready ?? Promise.resolve()
      started = true
      ready = (async () => {
      api<StatusView>("/api/status")
        .then((status) => set({ status }))
        .catch(() => set({ status: null }))
      try {
        const fromLink = new URLSearchParams(location.hash.slice(1)).get("key")
        if (fromLink && /^[A-Za-z0-9_-]{43}$/.test(fromLink)) {
          localStorage.setItem(KEY, fromLink)
          history.replaceState(null, "", location.pathname + location.search)
        }
        let key = localStorage.getItem(KEY)
        if (!key) {
          key = (await api<{ key: string }>("/api/me", { method: "POST" })).key
          localStorage.setItem(KEY, key)
        }
        set({ key })
        await get().refresh()
      } catch (err) {
        const noDatabase = err instanceof ApiFail && err.code === "NO_DATABASE"
        set({ error: noDatabase ? READ_ONLY : (err as Error).message, loading: false })
      }
      })()
      return ready
    },

    async refresh() {
      const key = get().key
      if (!key) return
      try {
        const profile = await api<ProfileView>("/api/me", { key })
        set({ profile, loading: false, error: null })
        // round-ups go out at the holder's own hour, so the server needs their time zone once they have anything to hear about
        if (!profile.settings.tz && (profile.telegram.linked || profile.adoptions.length > 0)) void get().saveSettings({}).catch(() => undefined)
      } catch (err) {
        set({ error: (err as Error).message, loading: false })
      }
    },

    addHolding: (assetId) =>
      withBusy(`h:${assetId}`, async () => {
        const profile = await api<ProfileView>("/api/me/holdings", { method: "POST", key: await keyReady(), body: JSON.stringify({ assetId }) })
        set({ profile })
      }),

    async importHoldings(text) {
      const r = await api<{ profile: ProfileView; added: string[]; unmatched: string[]; viaFund: string[]; skipped: string | null }>("/api/me/holdings/import", {
        method: "POST",
        key: await keyReady(),
        body: JSON.stringify({ text }),
      })
      set({ profile: r.profile })
      return r
    },

    removeHolding: (assetId) =>
      withBusy(`h:${assetId}`, async () => {
        const profile = await api<ProfileView>(`/api/me/holdings?assetId=${assetId}`, { method: "DELETE", key: await keyReady() })
        set({ profile })
      }),

    adopt: (thesisId) =>
      withBusy(`a:${thesisId}`, async () => {
        const profile = await api<ProfileView>("/api/me/adoptions", { method: "POST", key: await keyReady(), body: JSON.stringify({ thesisId }) })
        set({ profile })
      }),

    unadopt: (thesisId) =>
      withBusy(`a:${thesisId}`, async () => {
        const profile = await api<ProfileView>(`/api/me/adoptions?thesisId=${thesisId}`, { method: "DELETE", key: await keyReady() })
        set({ profile })
      }),

    async telegramLink() {
      const r = await api<{ url: string }>("/api/me/telegram", { method: "POST", key: await keyReady() })
      return r.url
    },

    telegramUnlink: () =>
      withBusy("tg", async () => {
        const profile = await api<ProfileView>("/api/me/telegram", { method: "DELETE", key: await keyReady() })
        set({ profile })
      }),

    telegramTest: () =>
      withBusy("tgtest", async () => {
        await api("/api/me/telegram/test", { method: "POST", key: await keyReady() })
      }),

    saveSettings(patch) {
      // shown at once; saves run one after another, each from the latest choices, so quick taps are never lost
      const before = get().profile
      if (before) set({ profile: { ...before, settings: { ...before.settings, ...patch } } })
      settingsChain = settingsChain
        .catch(() => undefined)
        .then(async () => {
          const latest = get().profile?.settings
          if (!latest) return
          const body = { ...latest, tz: latest.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone }
          const saved = await api<ProfileView>("/api/me/settings", { method: "PUT", key: await keyReady(), body: JSON.stringify(body) })
          set((s) => ({ profile: s.profile ? { ...saved, settings: s.profile.settings } : saved }))
        })
      return settingsChain.catch(async (err) => {
        await get().refresh()
        throw err
      })
    },

    saveNote: (assetId, body, reviewOn) =>
      withBusy(`n:${assetId}`, async () => {
        set({ profile: await api<ProfileView>("/api/me/notes", { method: "PUT", key: await keyReady(), body: JSON.stringify({ assetId, body, reviewOn }) }) })
      }),

    follow: (traderId) =>
      withBusy(`f:${traderId}`, async () => {
        set({ profile: await api<ProfileView>("/api/me/follows", { method: "POST", key: await keyReady(), body: JSON.stringify({ traderId }) }) })
      }),

    unfollow: (traderId) =>
      withBusy(`f:${traderId}`, async () => {
        set({ profile: await api<ProfileView>(`/api/me/follows?traderId=${traderId}`, { method: "DELETE", key: await keyReady() }) })
      }),

    feedback: (f, rating, category) => {
      const target = "thesisId" in f ? `thesis:${f.thesisId}` : `asset:${f.assetId}`
      return withBusy(`fb:${target}`, async () => {
        try {
          await api("/api/me/feedback", { method: "POST", key: await keyReady(), body: JSON.stringify({ ...f, rating, category }) })
        } catch (err) {
          // already recorded today counts as sent, so the button settles instead of erroring again
          if (!(err instanceof ApiFail && err.code === "ALREADY_SENT")) throw err
        }
        set((s) => ({ feedbackSent: { ...s.feedbackSent, [target]: true } }))
      })
    },

    setEmail: (email) =>
      withBusy("email", async () => {
        set({ profile: await api<ProfileView>("/api/me/email", { method: "PUT", key: await keyReady(), body: JSON.stringify({ email }) }) })
      }),

    removeEmail: () =>
      withBusy("email", async () => {
        set({ profile: await api<ProfileView>("/api/me/email", { method: "DELETE", key: await keyReady() }) })
      }),

    emailTest: () =>
      withBusy("emailtest", async () => {
        await api("/api/me/email/test", { method: "POST", key: await keyReady() })
      }),

    async exportData() {
      const res = await fetch("/api/me/export", { headers: { "x-nihility-key": (await keyReady()) ?? "" } })
      if (!res.ok) throw new ApiFail(res.status, "EXPORT", "Export failed")
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement("a")
      a.href = url
      a.download = "nihility-export.json"
      a.click()
      URL.revokeObjectURL(url)
    },

    async deleteAll() {
      await api("/api/me/export", { method: "DELETE", key: await keyReady() })
      localStorage.removeItem(KEY)
      started = false
      ready = null
      set({ key: null, profile: null })
      await get().init()
    },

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
