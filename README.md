<div align="center">

# NIHILITY

### Is the reason you own it still true?

[![Live](https://img.shields.io/badge/live-nihility--app.vercel.app-14151a)](https://nihility-app.vercel.app)
![Status](https://img.shields.io/badge/status-live-2ecc71)
[![Telegram](https://img.shields.io/badge/telegram-%40Nihility567__bot-2563eb)](https://t.me/Nihility567_bot)
![Day-one checks](https://img.shields.io/badge/day--one%20checks-4%2F4%20passing-2ecc71)
![Unit tests](https://img.shields.io/badge/tests-110%20unit%20%2B%209%20contract%20passing-2ecc71)
![Data](https://img.shields.io/badge/data-Centaur%20API%20v2-2563eb)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)

[![Pitch](https://img.shields.io/badge/read-the%20pitch-14151a)](docs/PITCH.md)
[![Design](https://img.shields.io/badge/read-the%20design-14151a)](docs/DESIGN.md)
[![Checks](https://img.shields.io/badge/run-day--one%20checks-14151a)](experiments/README.md)
[![Evidence](https://img.shields.io/badge/see-the%20evidence-14151a)](docs/EVIDENCE.md)

</div>

> **Status: live at [nihility-app.vercel.app](https://nihility-app.vercel.app).** Holdings, reason
> cards, adopting a reason, the ended view with the still-holding split, the scoreboard, share cards,
> the public record, the Centaur end webhook, the daily re-read and the Telegram bot
> ([@Nihility567_bot](https://t.me/Nihility567_bot)) all run on live data. Every row below says which is which.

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
| Landing | Live | [nihility-app.vercel.app](https://nihility-app.vercel.app) |
| Holdings: search, add, top live reason per holding | Live | `/dashboard`, reads `GET /v2/assets` and `/v2/assets/{id}/theses` through the server |
| Reason card: must be true, proven wrong if, time frame, backers with 30-day record, the other side, timeline | Live | `/dashboard/reason/{id}` |
| "This is why I hold" | Live | saved server-side under a hashed browser key; survives reloads and other devices with the key |
| Ended view and the still-holding split | Live | for Bitcoin on 12 Dec 2026 the app shows 10 invalidated reasons, 61 still holding, 22 with no live reason; `experiments/centaur.py` gives the same 10 / 61 / 22 |
| Centaur `thesis.ended` webhook | Live | endpoint registered; Centaur's signed test delivery was accepted on 12 Dec 2026; signatures checked against the published test vectors (`web/tests/signature.test.ts`) |
| Daily re-read (catches ends and reopens) | Live | Vercel Cron at 06:30 UTC; a forced reopen was detected on the production database and then removed |
| Public record | Live | `/dashboard/record`; fills as ends arrive |
| Telegram alerts and digest | Live | [@Nihility567_bot](https://t.me/Nihility567_bot) webhook set; the one-time link flow was run against production; a real phone received a test message and an end alert through the signed webhook path |
| Day-one data checks | Checked | 12 of 12 holdings have live reasons; 29 invalidated reasons, 248 backers, 120 still hold, 43 with no live reason ([experiments](experiments/README.md)) |
| Share cards | Live | every `/dashboard/reason/{id}` carries its own 1200x630 card and metadata; copy link and post on X |
| Reason scoreboard | Live | `/dashboard/scoreboard`: per trader, how the reasons they backed ended; a share only from 5 reasons up |
| Documents on the site | Live | `/docs/pitch`, `/docs/design`, `/docs/evidence`, `/docs/build`, `/docs/checks` (the repo is private) |
| Early warning before an end | Live in the daily job | Telegram message when traders on a reason's side fall by a quarter (and by 2 or more) since the last read |
| Price context | Live | price now, each side's average entry and open return, each backer's open return, from Centaur's open positions |
| Explore | Live | `/dashboard/explore`: top live reasons, recently ended, where traders piled in this week, by market |
| Follow a trader | Live | follow from backers or the scoreboard; their opens, adds, trims and closes arrive once a day |
| Your own reason | Live | a note per holding with a date to look again; Telegram reminder on that date |
| Import, settings, restore link, export, delete | Live | paste tickers or a broker CSV; digest daily, Mondays or off; a link that opens your list on another device; JSON download; delete everything |
| Trader page | Live | `/dashboard/trader/{id}`: 1, 7 and 30 day record, open positions with entries and returns, moves in the last 30 days, follow |
| Still holding, per reason you hold | Live | each adopted reason on Holdings says how many backers still hold its side, in red under half |
| Fund tickers | Live | VOO, SPY, IVV, QQQM, IWM, GLD, IAU, IBIT and more read as the asset they track, in search and import |
| Scoreboard controls | Live | sort by least or most often wrong, most played out; floor at 5 ended reasons; find a trader |
| Installable app | Live | web manifest; add to home screen opens the dashboard |
| Email alerts | Planned | built and switched off until a sending account is set up; see [build plan](docs/BUILD.md#later) |
| Broker sync, earnings calendar | Planned | each needs a data source Nihility does not have |
| Browser walk in Firefox | Passing | `python3 web/scripts/e2e_firefox.py`: landing links, add a holding, adopt, reload, reason, every page, Telegram offer |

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
- [Run the app](#run-the-app)
- [What Nihility is NOT](#what-nihility-is-not)
- [The problem](#the-problem)
- [What it does](#what-it-does)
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

## Run the app

```bash
cd web
npm install
vercel env pull .env.local     # or set DATABASE_URL and CENTAUR_API_KEY yourself
node --env-file=.env.local scripts/migrate.mjs
npm run dev                    # http://localhost:3000, the landing at /, the app at /dashboard
npm test                       # 110 unit and route tests
npm run test:contract          # 9 checks against the live Centaur API (needs CENTAUR_API_KEY)
python3 scripts/e2e_v2.py      # 13-step Firefox walk of a running build: the split, timeline, alert rules, scoreboard, signatures, message escaping
```

Server environment: `CENTAUR_API_KEY`, `DATABASE_URL` (Postgres), `CRON_SECRET`, `CENTAUR_WEBHOOK_SECRET`,
`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `NIHILITY_SITE_URL`. None of them reach the browser.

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

## What it does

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
secret. Built: Next.js on Vercel (`web/`), Postgres for adoptions, events and snapshots, Vercel Cron for the daily read.

## Attack → answer

| Abuse or failure | Answer | Test |
|---|---|---|
| A post carries HTML or prompt text | rendered as React text; escaped in Telegram HTML; never passed to a model | `web/tests/rules.test.ts` |
| Forged webhook delivery | `Centaur-Signature` verified on the raw body; unsigned or stale dropped | `web/tests/signature.test.ts` |
| Replayed delivery | deduplicated on event `id` (primary key) | `events` table, `ON CONFLICT DO NOTHING` |
| A reason reopens after an alert | the daily re-read sends a follow-up; both events stay in the record | `web/lib/alerts.ts` |
| "Still holding" read as "holding because of it" | the three-way split; headline uses `no_live_reason` | `test_3_still_holding_after_invalidation_is_split_honestly` |
| API key reaches the browser | `server-only` modules; the browser calls `/api/*` only | `web/lib/centaur/client.ts` |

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
