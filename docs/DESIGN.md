# Nihility: design

Status: built and live at https://nihility-app.vercel.app (code in `web/`), Telegram bot @Nihility567_bot.
Anything not yet confirmed against the live API is marked **day-one check**.

## 1. Data contract (Centaur REST v2)

All reads go through the server with the key in `CENTAUR_API_KEY`. The browser never sees it.

| Need | Read | Fields used |
|---|---|---|
| Ticker to asset | `GET /v2/assets?search=` | `results[].id`, `name`, `symbol`, `resolvedAssetClass` |
| Live reasons for an asset | `GET /v2/assets/{assetId}/theses` | `id`, `title`, `statement`, `mustBeTrue`, `wrongIf`, `side`, `status`, `horizon`, `category`, `importance`, `backerCount`, `debate` |
| Reasons that ended (last 30 days) | `GET /v2/assets/{assetId}/theses?state=ended` | `end.reason`, `end.at`, `end.check.citations` |
| One reason with its backers | `GET /v2/theses/{thesisId}?backerLimit=50` | `backers.items[].traderId`, `traderName`, `counts`, `holding`, `weight`, `reasons[].messageWrittenAt`, `reasons[].source`, `contextNote` |
| Backer track records | `GET /v2/traders/stats` | 7D / 30D win rate and median return |
| Push when a reason starts or ends | v2 webhook endpoint, event types `thesis.created`, `thesis.ended` | signed with `Centaur-Signature` |
| A holding with no reason yet | `POST /v2/thesis-feedback` with `assetId` | — |

Rules taken from the API docs and kept in the product:

- Theses update once a day. `generation.dirty: true` means counts may run ahead of the last update.
- An ended thesis can read live again (reopened, a later check disagreed, a late post moved the end).
  Nihility never calls a reason "dead"; it says "ended as of <date>" and follows up on a reopen.
- A check ends a thesis only when a second, independent check agrees. Nihility adds no judgement of
  its own on top.
- Thesis text comes from social posts and context notes from web pages: always rendered as escaped
  text, never as HTML, never fed to a model as instructions.

## 2. The five screens

| Screen | What it shows | Source |
|---|---|---|
| Holdings | Tickers the user typed, each with its top live reason and a status dot | assets + asset theses |
| Reason card | Title, "proven wrong if", time frame, backers, still-holding count, top backers' record, the strongest opposing reason | thesis detail + trader stats + `debate.counterpartIds` |
| Adopt | "This is why I hold": the user marks one or more reasons as theirs | local store keyed by `thesisId` |
| Ended | The reason, when it ended, why (`invalidated`, `played_out`, `target_hit`, `expired`), the check citations, the still-holding split | ended theses + backers |
| Public record | Every reason Nihility has flagged, what happened to it since, including reopens | our own event log |

## 3. Decision rules (all arithmetic, no model)

**Still-holding split.** For an ended thesis on side S:

```
still            = backers whose holding.direction == S
other_live       = still ∩ traders counting on any live thesis on the same asset and side S
no_live_reason   = still − other_live
```

The card shows both numbers. The headline uses `no_live_reason` only, because a trader in
`other_live` may hold for a reason that is still standing. Live result on 12 Dec 2026: see
`experiments/README.md`.

**Timeline.** Before launch: count backer reasons per month from `reasons[].messageWrittenAt`
("traders voicing this reason"). After launch: one daily snapshot of `importance`, `backerCount`
and `status` per adopted thesis. The chart labels both series and says "at least" because the
backer list caps at 50 and each backer's reason list can be shorter than `reasonsTotal`.

**Time frame badge.** `horizon`: `tactical` = short term, `swing` = medium term,
`structural` = long term. An ended short-term reason does not alert a user whose adopted reason
is long term.

**Alerting.** Instant push only when a reason the user adopted ends or reopens. Everything else
goes into one round-up at the hour the holder picks, sent only when something in it is new. Webhook deliveries are deduplicated on the event `id`.

**Reason scoreboard.** Per trader, over the ended theses they backed: played out, target hit,
invalidated, expired. Shown as counts with the sample size, never as a bare percentage below a
minimum sample (**day-one check**: pick the minimum from real distributions).

## 4. Architecture

```mermaid
flowchart TB
  subgraph Client["Browser"]
    direction LR
    UI["Holdings · Reason card · Ended · Record"]
  end
  subgraph Server["Nihility server"]
    direction LR
    API["read routes<br/>key stays here"]
    HOOK["webhook receiver<br/>verifies Centaur-Signature"]
    SNAP["daily snapshot job"]
    STORE[("adoptions · snapshots · event log")]
  end
  subgraph Centaur["Centaur API v2"]
    direction LR
    REST["assets · theses · traders/stats"]
    WH["thesis.created / thesis.ended"]
  end
  subgraph Out["Delivery"]
    direction LR
    TG["Telegram bot"]
    MAIL["email: ends and round-ups"]
  end
  UI --> API
  API --> REST
  WH --> HOOK
  HOOK --> STORE
  SNAP --> REST
  SNAP --> STORE
  HOOK --> TG
  HOOK --> MAIL
```

The browser only talks to the Nihility server. The server is the only thing that holds the API key
and the webhook signing secret.

## 5. Threats and what answers them

| Abuse or failure | Answer |
|---|---|
| A post contains HTML or prompt text | escaped on render; never passed to a model |
| Forged webhook delivery | signature checked against the stored secret; unsigned or stale deliveries dropped |
| Duplicate or replayed deliveries | deduplicated on the event `id` |
| A reason reopens after we alerted | follow-up message; both events kept in the public record |
| "Still holding" read as "holding because of it" | the split above; headline uses `no_live_reason` only |
| A hidden or muted trader changes a count | counts read as "at least"; muted flag respected |
| Key leaks to the client | only server routes call Centaur; `.env` is gitignored |

## 6. Open day-one checks

- ~~Webhook delivery of `thesis.ended` to a v2 endpoint~~: endpoint registered and a signed test delivery accepted on 12 Dec 2026.
- ~~Minimum sample for the reason scoreboard~~: 5 ended reasons before a share is shown; below that, counts only.
- Rate limits under the daily snapshot job across all adopted theses.
