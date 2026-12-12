<div align="center">

# NIHILITY

### Is the reason you own it still true?

![Status](https://img.shields.io/badge/status-design%20stage-f59e0b)
![Day-one checks](https://img.shields.io/badge/day--one%20checks-4%2F4%20passing-2ecc71)
![Data](https://img.shields.io/badge/data-Centaur%20API%20v2-2563eb)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)

[![Pitch](https://img.shields.io/badge/read-the%20pitch-14151a)](docs/PITCH.md)
[![Design](https://img.shields.io/badge/read-the%20design-14151a)](docs/DESIGN.md)
[![Checks](https://img.shields.io/badge/run-day--one%20checks-14151a)](experiments/README.md)
[![Evidence](https://img.shields.io/badge/see-the%20evidence-14151a)](docs/EVIDENCE.md)

</div>

> **Status: design stage.** The product is not built yet. What exists today is the design and four
> read-only checks against the live Centaur API that prove the data it needs is there. Every row
> below says which is which.

Type what you own. Nihility shows the reasons traders with real money in give for holding it or
betting against it: what must be true, what would prove it wrong, how many back it and who is still
in. Tap the reason that is yours, and Nihility tells you the day it is proven wrong, with the
sources. You never write a word.

```
A REASON  ≠  A PRICE MOVE        STILL HOLDING  ≠  STILL RIGHT
```

## Live status

| Surface | Status | The evidence |
|---|---|---|
| Live reasons for common holdings | Checked | 12 of 12 tested holdings have live reasons ([test 1](experiments/README.md)) |
| Fields for the reason card (`wrongIf`, `debate`, backers, `holding`) | Checked | [test 2](experiments/README.md) |
| "Proven wrong, still holding" split | Checked | 29 invalidated reasons, 248 backers: 120 still hold, 43 with no live reason left ([test 3](experiments/README.md)) |
| Timeline from before launch | Checked | rebuilt from reason post dates back to September ([test 4](experiments/README.md)) |
| Web app | Not built | [build plan](docs/BUILD.md) |
| Alerts (webhooks, Telegram, digest) | Not built | `thesis.ended` delivery is a day-one check in [design](docs/DESIGN.md#6-open-day-one-checks) |
| Hosted deployment | None yet | — |

## The 20-second pitch

People buy for a reason and then only watch the price. The price tells you what happened, not
whether your reason still holds. Apps that try to fix this make you write the reason yourself and
then let a model guess from the news.

Nihility skips both. The reasons come from traders who already hold the position, each with the
condition that would prove it wrong. When a reason ends, the verdict is Centaur's published end
(a price level crossed, a target hit, silence, or two independent checks that agree, with
citations), never our guess. And for every reason proven wrong, Nihility shows who kept holding
anyway.

Live example from the checks: *"Market hedging positioning signals capped downside for Bitcoin"*
ended as invalidated on 3 Dec 2026. 18 of its 33 backers were still long; 7 of them had no live
reason left.

## Table of contents

- [Live status](#live-status)
- [The 20-second pitch](#the-20-second-pitch)
- [▶ Run the day-one checks](#-run-the-day-one-checks)
- [What Nihility is NOT](#what-nihility-is-not)
- [The problem](#the-problem)
- [What it will do](#what-it-will-do)
- [Without Centaur, there is no Nihility](#without-centaur-there-is-no-nihility)
- [How a verdict is decided](#how-a-verdict-is-decided)
- [Architecture](#architecture)
- [Attack → answer](#attack--answer)
- [Limitations](#limitations)
- [Build plan](#build-plan)
- [Documentation](#documentation)
- [License](#license)

## ▶ Run the day-one checks

```bash
cp .env.example .env            # paste a free key from app.centaur.io > Settings > API Keys
set -a; . ./.env; set +a
python3 -m unittest -v experiments/test_day_one.py
```

Standard library only, read-only calls. The full verbatim output from 12 Dec 2026 is in
[`experiments/README.md`](experiments/README.md); the summary line:

```text
invalidated theses=29 backers=248 still_holding=120 with_other_live_reason=77 no_live_reason=43
Ran 4 tests in 100.941s
OK
```

## What Nihility is NOT

- **Not a journal.** You do not write anything. Thesis journals and monitors already exist; they all
  start from a reason the user types. Nihility starts from reasons people with positions have
  already stated.
- **Not a news monitor.** No model reads headlines and decides your reason broke.
- **Not trading advice or a copy-trading tool.** It places no trades and suggests none.
- **Not a claim about motives.** "Still holding" is a position, not a reason; the split below keeps
  those apart.

## The problem

A reason to own something is a bet on a fact: capex keeps rising, the dollar keeps falling, a bill
passes. Facts change quietly while the chart only shows the price. The people best placed to say
whether the fact still holds are the traders with money on it, and they state their reasons in
public every day. Nobody connects those reasons to the person holding the same asset, and nobody
keeps score of which reasons survive.

## What it will do

- **Reason cards** — per holding: title, what must be true, what would prove it wrong, time frame,
  backers, how many still hold, their record.
- **"This is why I hold"** — one tap adopts a reason; alerts follow only adopted reasons.
- **The other side** — the strongest opposing reason and the question both sides argue about.
- **Ended, with proof** — why and when it ended, the original post, the cited sources.
- **Proven wrong, still holding** — still holding, moved to another live reason, no live reason left.
- **Timeline** — support for a reason over time, rebuilt from post dates, then daily snapshots.
- **Reason scoreboard** — which traders' reasons play out and which get proven wrong.
- **Quiet by default** — one daily digest; an instant message only when an adopted reason ends or reopens.
- **Public record** — every reason flagged and what happened next, reopens included, with share cards.

## Without Centaur, there is no Nihility

| Nihility needs | Why only Centaur gives it | Without it |
|---|---|---|
| Reasons tied to positions | theses with backers and each backer's `holding` | opinions with nothing at stake |
| A neutral end to a reason | `wrongIf` and target levels, silence windows, two agreeing checks with `end.check.citations` | our own model guessing |
| The opposing case | `debate.counterpartIds` and `crux` per asset | a one-sided feed |
| A push when a reason ends | `thesis.ended` webhooks | polling and diffing every thesis |
| Who still holds after being wrong | backer `holding` joined with live theses on the same side | no public source carries both |

## How a verdict is decided

Every number on screen is either Centaur's published state or arithmetic on it. For a reason on
side S that ended as invalidated:

```
still            = backers whose holding.direction == S
other_live       = still ∩ traders counting on any live reason on the same asset and side S
no_live_reason   = still − other_live
```

The card shows all three; the headline uses `no_live_reason`. Full rules, including the timeline,
time-frame badges and alerting, are in [docs/DESIGN.md](docs/DESIGN.md#3-decision-rules-all-arithmetic-no-model).

## Architecture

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
    MAIL["email digest"]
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

The browser only talks to the Nihility server; the server alone holds the API key and the webhook
secret. Planned, not built.

## Attack → answer

| Abuse or failure | Answer | Test |
|---|---|---|
| A post carries HTML or prompt text | escaped on render, never passed to a model | planned |
| Forged webhook delivery | `Centaur-Signature` verified; unsigned or stale dropped | planned |
| Replayed delivery | deduplicated on event `id` | planned |
| A reason reopens after an alert | follow-up message; both events in the public record | planned |
| "Still holding" read as "holding because of it" | the three-way split; headline uses `no_live_reason` | `test_3_still_holding_after_invalidation_is_split_honestly` |
| API key reaches the browser | server-only routes; `.env` gitignored | planned |

## Limitations

- **Counts are "at least".** Hidden or muted traders and the 50-backer page cap can hide backers.
- **Reasons can reopen.** Centaur recomputes daily; Nihility says "ended as of <date>".
- **Daily, not live.** Theses update once a day.
- **History is partial before launch.** The detail read returns a subset of each backer's reasons
  (83 of 128 for the sample thesis), so the backfilled timeline is a lower bound.

## Build plan

Ten steps, each with an acceptance line, in [docs/BUILD.md](docs/BUILD.md).

## Documentation

| File | What it holds |
|---|---|
| [docs/PITCH.md](docs/PITCH.md) | the full pitch: problem, features, why Centaur, demo, limits |
| [docs/DESIGN.md](docs/DESIGN.md) | data contract, screens, decision rules, threats, open checks |
| [docs/BUILD.md](docs/BUILD.md) | build steps and acceptance criteria |
| [docs/EVIDENCE.md](docs/EVIDENCE.md) | every figure with its source, and related products |
| [experiments/README.md](experiments/README.md) | the day-one checks and their verbatim output |

## License

[MIT](LICENSE).
