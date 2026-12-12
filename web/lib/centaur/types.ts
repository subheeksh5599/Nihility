// Shapes of the Centaur REST v2 reads Nihility uses, taken from live responses
// (12 Dec 2026) and https://api.centaur.io/v2/openapi.json. Text fields come
// from social posts: render them as text, never as HTML.

export type Side = "long" | "short" | "both"
export type Horizon = "tactical" | "swing" | "structural"
export type EndReason = "invalidated" | "target_hit" | "expired" | "played_out"

export interface Asset {
  id: number
  name: string
  symbol: string
  slug: string | null
  logoUrl: string | null
  assetClass: string | null
  resolvedAssetClass: string | null
}

export interface Citation {
  title: string
  url: string
  publishedOn?: string | null
}

export interface ThesisEnd {
  at: string
  reason: EndReason | string
  reasonId: number | null
  silenceDays: number | null
  check?: { citations: Citation[] } | null
}

export interface Thesis {
  id: number
  kind: string
  side: Side
  title: string
  statement: string
  category: string
  horizon: Horizon | string
  mustBeTrue: string
  wrongIf: string
  status: string
  importance: number
  backerCount: number
  firstVoicedAt: string | null
  lastSupportAt: string | null
  end: ThesisEnd | null
  debate: { id: number; crux: string; counterpartIds: number[] } | null
  supportCounts?: { voices: number; tradeEvents: number; tradeViews: number }
}

export interface Generation {
  id: number
  activatedAt?: string
  finalizedAt?: string
  asOfDay?: string
  dirty: boolean
  state?: string
}

export interface AssetTheses {
  assetId: number
  generation: Generation | null
  theses: Thesis[]
}

export interface Holding {
  positionId: number
  direction: "long" | "short"
  openedAt: string
}

export interface BackerReason {
  id: number
  side: Side
  horizon: string
  messageWrittenAt: string | null
  attachedThesisId: number | null
  source: { messageId: string; title: string; statement: string; wrongIf: string; truncated: boolean } | null
}

export interface Backer {
  traderId: number
  traderName: string
  muted: boolean
  counts: boolean
  weight: number
  firstVoicedAt: string | null
  lastVoicedAt: string | null
  holding: Holding | null
  reasonsTotal: number
  reasons: BackerReason[]
}

export interface ThesisDetail {
  thesisId: number
  generation: Generation | null
  contextNote: { text: string; checkedAt: string; citations: Citation[] } | null
  thesis: Thesis & { assetId?: number }
  backers: { items: Backer[]; total: number; returned: number }
}

export interface TraderStats {
  traderId: number
  source: { platform: string; displayName: string; handle: string | null; profileUrl: string | null; avatarUrl: string | null } | null
  summary: {
    timeBasedPerformances: Record<"1D" | "7D" | "30D", { winRatePercentage: number | null; medianReturnPercentage: number | null; positionsCount: number } | undefined>
  } | null
}
