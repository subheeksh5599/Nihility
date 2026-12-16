// JSON shapes the Nihility API returns to the dashboard. Shared by server routes and client code.
import type { Asset, Citation, Side, Thesis } from "./centaur/types"
import type { StillHoldingSplit } from "./rules"

export interface PriceView {
  current: number | null
  quote: string | null
  long: { positions: number; avgEntry: number | null; avgReturn: number | null }
  short: { positions: number; avgEntry: number | null; avgReturn: number | null }
}

export interface AssetView {
  asset: Asset
  price: PriceView | null
  positioning: { openLongPositionsCount: number; openShortPositionsCount: number; distinctHoldersCount: number; longPercentage: number; shortPercentage: number; dataComputedAt: string } | null
  live: Thesis[]
  ended: Thesis[]
  asOfDay: string | null
}

export interface BackerRow {
  traderId: number
  name: string
  handle: string | null
  profileUrl: string | null
  counts: boolean
  muted: boolean
  holding: "long" | "short" | null
  holdingSince: string | null
  openReturn: number | null
  weight: number
  reasonsTotal: number
  lastVoicedAt: string | null
  winRate30d: number | null
  medianReturn30d: number | null
  positions30d: number | null
}

export interface ReasonView {
  thesis: Thesis
  asset: Asset | null
  contextNote: { text: string; checkedAt: string; citations: Citation[] } | null
  backers: BackerRow[]
  backersTotal: number
  backersReturned: number
  counterparts: Thesis[]
  timeline: { month: string; voices: number }[]
  timelineReturned: number
  timelineTotal: number
  split: StillHoldingSplit | null
  sideHeld: { long: number; short: number; none: number }
  price: PriceView | null
}

export interface SplitRow extends StillHoldingSplit {
  thesisId: number
  title: string
  side: Side
  endedAt: string | null
}

export interface ProfileView {
  holdings: { assetId: number; symbol: string; name: string; logoUrl: string | null; addedAt: string }[]
  adoptions: {
    thesisId: number
    assetId: number
    title: string
    side: Side
    horizon: string | null
    adoptedAt: string
    lastState: "live" | "ended"
    lastReason: string | null
    lastEndAt: string | null
    checkedAt: string | null
  }[]
  telegram: { linked: boolean; username: string | null; linkedAt: string | null }
  settings: { digest: "changes" | "weekly" | "off"; earlyWarnings: boolean; followMoves: boolean; hour: number; tz: string | null }
  notes: { assetId: number; body: string; reviewOn: string | null; updatedAt: string }[]
  follows: { traderId: number; traderName: string; followedAt: string }[]
  email: { address: string; confirmed: boolean; confirmedAt: string | null; sentAt: string | null } | null
}

export interface StatusView {
  centaur: boolean
  database: boolean
  telegram: { configured: boolean; username: string | null }
  email: { configured: boolean }
  webhook: { secretSet: boolean; lastDelivery: string | null }
  dailyRun: { lastRun: string | null; summary: Record<string, unknown> | null }
}

export interface RecordRow {
  id: string
  source: "webhook" | "daily"
  kind: "ended" | "reopened" | "created" | "test"
  thesisId: number | null
  assetId: number | null
  title: string | null
  side: string | null
  endReason: string | null
  endAt: string | null
  backerCount: number | null
  adoptedBy: number
  receivedAt: string
}

export interface ApiError {
  error: string
  code: string
}

export interface ScoreboardView {
  assetIds: number[]
  endedReasons: number
  minSample: number
  rows: (import("./rules").ScoreRow & { profileUrl: string | null; handle: string | null })[]
}

export type ExploreRow = Thesis & { assetId: number; asset: { id: number; name: string; symbol: string; logoUrl: string | null } | null }

export type TraderView = NonNullable<Awaited<ReturnType<typeof import("./reads").traderView>>>

export type TraderReasonsView = Awaited<ReturnType<typeof import("./reads").traderReasons>>
export type TraderHitView = { id: number; name: string; handle: string | null; avatarUrl: string | null; audience: number | null; platform: string | null }
