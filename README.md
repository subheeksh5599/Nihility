<div align="center">

# NIHILITY

### Is the reason you own it still true?

[![Live](https://img.shields.io/badge/live-nihility--app.vercel.app-14151a)](https://nihility-app.vercel.app)
![Status](https://img.shields.io/badge/status-live-2ecc71)
[![Telegram](https://img.shields.io/badge/telegram-%40Nihility567__bot-2563eb)](https://t.me/Nihility567_bot)
![Email](https://img.shields.io/badge/email-alerts%20live-2ecc71)
![Day-one checks](https://img.shields.io/badge/day--one%20checks-4%2F4%20passing-2ecc71)
![Unit tests](https://img.shields.io/badge/tests-201%20unit%20%2B%2012%20contract%20passing-2ecc71)
![Browser walks](https://img.shields.io/badge/browser%20walks-27%20steps%20passing-2ecc71)
![Data](https://img.shields.io/badge/data-Centaur%20API%20v2-2563eb)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)

[![Open the app](https://img.shields.io/badge/open-the%20app-14151a)](https://nihility-app.vercel.app/dashboard)
[![Pitch](https://img.shields.io/badge/read-the%20pitch-14151a)](docs/PITCH.md)
[![Design](https://img.shields.io/badge/read-the%20design-14151a)](docs/DESIGN.md)
[![Checks](https://img.shields.io/badge/run-day--one%20checks-14151a)](experiments/README.md)
[![Evidence](https://img.shields.io/badge/see-the%20evidence-14151a)](docs/EVIDENCE.md)
[![Demo video](https://img.shields.io/badge/watch-the%202%3A30%20demo-c4302b)](https://youtu.be/s7Vz1dB6mYY)

<a href="https://youtu.be/s7Vz1dB6mYY"><img src="docs/media/demo-poster.png" alt="Nihility demo video, 2 minutes 30 seconds" width="720"></a>

<sub><a href="https://youtu.be/s7Vz1dB6mYY">Nihility: is the reason you own it still true?</a> · 2:30 · on YouTube</sub>

</div>

> **Status: live at [nihility-app.vercel.app](https://nihility-app.vercel.app).** Every screen below
> runs on Centaur's live data. The end webhook, the daily re-read and the Telegram bot
> ([@Nihility567_bot](https://t.me/Nihility567_bot)) are wired to production, and a real phone has
> received an end alert through the signed webhook path. Email alerts are live too: a real inbox has
> received the confirmation, a test and a round-up, and the one-click unsubscribe stops them.

**A feed of traders' calls is something you have to keep opening. Nihility watches the one reason
you hold and messages you the day it ends.**

Type what you own. Nihility shows the reasons traders with real money in give for holding it or
betting against it: what must be true, what would prove it wrong, how many back it and who is still
in. Tap the reason that is yours, and Nihility tells you the day it is proven wrong, on Telegram or
email, with the sources. You never write a word, and no model ever decides your reason broke. The
one alert we built that claimed to predict an end, we [backtested](docs/BACKTEST.md), found wanting,
and renamed for what it measures.

```
A REASON  ≠  A PRICE MOVE        STILL HOLDING  ≠  STILL RIGHT
```

## Live status

| Surface | Status | The evidence |
|---|---|---|
| Landing | Live | [nihility-app.vercel.app](https://nihility-app.vercel.app) |
| Demo video | Live | [2:30 on YouTube](https://youtu.be/s7Vz1dB6mYY); the clicks and narration are in [demo/CLICKS.md](demo/CLICKS.md) |
| Holdings: search, add, top live reason per holding | Live | `/dashboard`, reads `GET /v2/assets` and `/v2/assets/{id}/theses` through the server |
| What you would get, before you hold a reason | Live | a holder with no reason yet sees the newest real end alert exactly as the bot sent it (the same `messageFor`), read from the record of ends Centaur's webhook delivered |
| Reason card: must be true, proven wrong if, time frame, backers with 30-day record, the other side, timeline | Live | `/dashboard/reason/{id}` |
| "This is why I hold" | Live | saved server-side under a hashed browser key; survives reloads and other devices with the key |
| Ended view and the still-holding split | Live | for Bitcoin on 12 Dec 2026 the app shows 10 invalidated reasons, 61 still holding, 22 with no live reason; `experiments/centaur.py` gives the same 10 / 61 / 22 |
| Centaur `thesis.ended` webhook | Live | endpoint registered; Centaur's signed test delivery was accepted on 12 Dec 2026; signatures checked against the published test vectors (`web/tests/signature.test.ts`) |
| Daily re-read (catches ends and reopens) | Live | Vercel Cron at 06:30 UTC; a forced reopen was detected on the production database and then removed |
| Telegram alerts and round-up | Live | a real phone received a test message and an end alert sent through the signed webhook path on 13 Dec 2026 (`web/scripts/tg-proof.mjs`) |
| Backers leaving | Live | in your round-up when traders on a reason's side fall by a quarter, and by 2 or more, in a day. [Backtested](docs/BACKTEST.md) on 1,936 reasons: it came before 4 of 13 reasons that played out and 1 of 41 proven wrong, so it means exits, not failure, and says only that |
| Still holding, per reason you hold | Live | each adopted reason on Holdings says how many backers still hold its side, in red under half |
| Price context | Live | price now, each side's average entry and open return, each backer's open return, from Centaur's open positions |
| Explore | Live | `/dashboard/explore`: top live reasons, recently ended, where traders piled in this week, by market |
| Trader page and follow | Live | `/dashboard/trader/{id}`: 1, 7 and 30 day record, open positions, moves in the last 30 days; a followed trader's opens, adds, trims and closes arrive in your round-up |
| Check an account | Live | `/dashboard/check`: paste an X handle, a profile link or a name and see the reasons that trader backs, which were proven wrong, and which they kept holding after; each account page carries its own share card. On 16 Dec 2026 @TheLongInvest read 13 live reasons, 8 proven wrong, 6 still held after being proven wrong, the same on every reload |
| Reason scoreboard | Live | `/dashboard/scoreboard`: per trader, how the reasons they backed ended; sort by least or most often wrong; a share only from 5 reasons up |
| Public record | Live | `/dashboard/record`; fills as ends arrive |
| Your own reason | Live | a note per holding with a date to look again; it comes back in your round-up on that date |
| Import | Live | paste tickers or a broker CSV; VOO, SPY, IVV, QQQM, IWM, GLD, IAU, IBIT and more read as the asset they track |
| You choose when | Live | ends and reopens arrive at once; everything else waits for one round-up at the hour you pick, in your time zone, and only on days something changed (or Mondays, or off) |
| Restore link, export, delete | Live | a link that opens your list on another device; JSON download; delete everything |
| Share cards | Live | every `/dashboard/reason/{id}` carries its own 1200x630 card and metadata; copy link and post on X |
| Documents on the site | Live | `/docs/pitch`, `/docs/design`, `/docs/evidence`, `/docs/backtest`, `/docs/build`, `/docs/checks` |
| `/why` on Telegram | Live | `/why NVDA` in a chat with the bot, or in any group it is in, answers with the top live reason, what would prove it wrong and how many backers still hold; a bare ticker works in a private chat, and `@Nihility567_bot NVDA` typed in any chat offers the same answer inline |
| Feedback to Centaur | Live | "Does Centaur read this reason right?" on every reason, and "Tell Centaur a reason is missing" on a holding with none; passed to Centaur's `POST /v2/thesis-feedback`, one per holder and target a day |
| Keeps working when Centaur does not | Live | every cached read keeps Centaur's last good answer; a refused key, a rate limit, an outage or a missing key serves that answer instead of an error page |
| Runs without a database | Live | with only `CENTAUR_API_KEY` set, every reason, asset, trader and explore page works and Holdings says it is read-only |
| Installable app | Live | web manifest; add to home screen opens the dashboard |
| Day-one data checks | Checked | 12 of 12 holdings have live reasons; 29 invalidated reasons, 248 backers, 120 still hold, 43 with no live reason ([experiments](experiments/README.md)) |
| Email alerts | Live | the same alerts as Telegram by email; a confirm link first, one-click unsubscribe in every email. On 13 Dec 2026 a confirmation, a test and a round-up reached real Proton and Gmail inboxes through Brevo |
| Broker sync, earnings calendar | Planned | each needs a data source Nihility does not have |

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
- [Screenshots](#screenshots)
- [▶ Run the day-one checks](#-run-the-day-one-checks)
- [What Nihility is NOT](#what-nihility-is-not)
- [The problem](#the-problem)
- [What it does](#what-it-does)
- [Check an account](#check-an-account)
- [A holder's week, step by step](#a-holders-week-step-by-step)
- [What you get told, and when](#what-you-get-told-and-when)
- [Without Centaur, there is no Nihility](#without-centaur-there-is-no-nihility)
- [How a verdict is decided](#how-a-verdict-is-decided)
- [Architecture](#architecture)
- [Where each rule is enforced](#where-each-rule-is-enforced)
- [Attack → answer](#attack--answer)
- [Engineering decisions and the traps that taught me something](#engineering-decisions-and-the-traps-that-taught-me-something)
- [The app](#the-app)
- [Security](#security)
- [Limitations](#limitations)
- [Tech stack](#tech-stack)
- [Project layout](#project-layout)
- [Run it yourself](#run-it-yourself)
- [Configuration](#configuration)
- [Deploy](#deploy)
- [Tests](#tests)
- [Build plan](#build-plan)
- [Documentation](#documentation)
- [License](#license)

## Screenshots

All six were taken from the live site on 13 Dec 2026 with a fresh profile that was deleted afterwards.

| | |
|---|---|
| ![Holdings](docs/media/holdings.webp) | ![NVIDIA](docs/media/asset.webp) |
| **Holdings**: three holdings imported in one paste; the NVIDIA reason this holder picked shows *19 of 42 backers still hold long, fewer than half*. | **An asset**: NVIDIA at $128.29; longs got in at $170.28 on average and sit at −23.1% across 57 positions; 57 long against 8 short. |
| ![Reason](docs/media/reason.webp) | ![Trader](docs/media/trader.webp) |
| **A reason**: what must be true, what proves it wrong under the dashed line, Centaur's latest check with its source, and where the 42 backers stand: 19 long, 1 short, 22 with no position. | **A trader**: The Long Investor: 40% of positions won over 30 days, median −4.0% over 72 positions, 33 open now with entry, mark and return. |
| ![Explore](docs/media/explore.webp) | ![Ended](docs/media/ended.webp) |
| **Explore**: the reasons carrying the most weight across every market today, filterable by stocks, crypto, indices and commodities. | **Ended**: on these holdings, 17 reasons proven wrong in 30 days; 108 of their backers still on the same side, 40 of them with no live reason left. |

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

- **Not a journal.** You do not have to write anything. Thesis journals and monitors already exist;
  they all start from a reason the user types. Nihility starts from reasons people with positions
  have already stated. Writing your own note is there if you want it, never required.
- **Not a news monitor.** No model reads headlines and decides your reason broke.
- **Not trading advice or a copy-trading tool.** It places no trades and suggests none. Following a
  trader tells you what they did; it does nothing with your money.
- **Not a claim about motives.** "Still holding" is a position, not a reason; the split below keeps
  those apart.
- **Not a price app.** Prices appear only where they help read a reason: the mark on traders' open
  positions, their entries and returns.

## The problem

A reason to own something is a bet on a fact: capex keeps rising, the dollar keeps falling, a bill
passes. Facts change quietly while the chart only shows the price. The people best placed to say
whether the fact still holds are the traders with money on it, and they state their reasons in
public every day. Nobody connects those reasons to the person holding the same asset, and nobody
keeps score of which reasons survive.

## What it does

- **Reason cards**: for each holding, the title, what must be true, what would prove it wrong, time frame,
  backers, how many still hold, their record.
- **"This is why I hold"**: one tap adopts a reason; alerts follow only adopted reasons.
- **Still holding, at a glance**: every reason you hold shows how many of its backers still hold
  its side, in red once fewer than half do.
- **Backers leaving**: when a quarter of the traders on your reason's side close or flip in a day,
  it is in your round-up. A [backtest](docs/BACKTEST.md) found traders leave more often when a
  reason plays out than when it breaks, so the message says traders left, never that it is failing.
- **The other side**: the strongest opposing reason and the question both sides argue about.
- **Ended, with proof**: why and when it ended, the original post, the cited sources.
- **Proven wrong, still holding**: still holding, moved to another live reason, no live reason left.
- **Price context**: price now, where each side got in, how each backer's position stands.
- **Timeline**: support for a reason over time, rebuilt from post dates, then daily snapshots.
- **Traders**: each backer has a page with their record and open positions; follow one and their
  moves arrive in your round-up.
- **Check an account**: paste a trader's X handle and see their reasons, which were proven wrong,
  and which they kept holding anyway; one link to share.
- **Reason scoreboard**: which traders' reasons play out and which get proven wrong, sortable.
- **Explore**: top live reasons in every market, recent ends, and where traders piled in this week.
- **Your own words**: a note per holding with a date to look again, sent back to you on that day.
- **You choose when**: ends and reopens arrive at once, on Telegram, email, or both. Everything
  else waits for one round-up at the hour you pick, sent only on days something changed. Never the same news twice.
- **Public record**: every reason flagged and what happened next, reopens included, with share cards.
- **Ask the bot**: `/why NVDA` in Telegram, in a private chat or a group, gives the top live reason
  and what would prove it wrong.
- **Tell Centaur**: rate how Centaur reads a reason, or report a missing one; it goes to Centaur's
  own feedback.
- **No account**: a random key in your browser; a restore link moves it to another device; export
  and delete are one click each.

## Check an account

Someone on X says they are long for a reason. Paste their handle at
[`/dashboard/check`](https://nihility-app.vercel.app/dashboard/check) and Nihility shows:

- **Live reasons**: the reasons they back today, each with what would prove it wrong.
- **Proven wrong**: their reasons that ended as invalidated in the last 30 days.
- **Proven wrong, still holding**: of those, the ones where they still hold the side the reason
  argued, and how many of them have no other live reason of theirs on that side.

A handle with or without `@`, an `x.com/<handle>` link or a plain name all work; an exact handle
match opens the account straight away. The account page (`/dashboard/trader/{id}`) carries its own
1200x630 share card with the three counts and the latest proven-wrong reason they kept holding, and
a copy line for an X post. The line states counts and never a verdict on the person.

**How it is read.** Centaur has no "reasons by trader" read. Nihility picks the six assets the
trader holds now or posted views on lately (a held asset weighs 5, a view 1), reads each asset's
top 10 live reasons and every reason that ended there in the last 30 days, and keeps those that
list the trader as a backer. Their backer row says whether they still hold the side. Every count is
labelled *at least*: a reason on an unscanned asset, or past the first 50 backers, is not seen.

**Same numbers on every reload.** The first build capped the ended reasons read per asset, so a
new ending pushed an older one out of the list and an account's counts drifted from one day to the
next. Every ended reason Centaur lists is read now. A detail read that fails is retried once; one
that still fails is counted, the page says *Centaur did not answer for N of the reasons*, and that
answer is not cached, so the next visit reads again. Three test accounts gave identical counts on
every reload before release.

| Route | What it does |
|---|---|
| `/api/traders/search?q=` | Centaur's trader directory by handle, link or name; junk is refused before Centaur is asked |
| `/api/traders/{id}/reasons` | the scan above: live, ended, proven wrong, still holding, and how many reads went unanswered; an hour at the edge when complete, never cached when partial |

## A holder's week, step by step

1. **Monday.** She pastes `NVDA, BTC, VOO` from her broker. VOO is read as the S&P 500, the other two
   match directly. Each holding shows its strongest live reason, by weight.
2. She opens NVIDIA, reads *"Hyperscaler AI spending keeps demand for NVIDIA's data-centre compute
   strong"*, sees the line that would prove it wrong, sees the opposing short case, and taps
   **This is why I hold**. On Alerts she taps **Connect Telegram** and **Start** in the bot.
3. On Alerts she sets her round-up to **9:00 am**. Every day the job re-reads her reason from Centaur
   and stores a snapshot; at 9:00 her time she hears only if something moved by at least two
   traders since she was last told. Most days she hears nothing.
4. **Wednesday.** Traders holding long on that reason drop from 8 to 4 between two reads. Her 9:00
   round-up opens with **backers leaving**. The reason is still live, and the message says so;
   it does not say the reason is failing, because the backtest shows exits come more often when a
   reason works.
5. **Friday.** Centaur ends the reason as invalidated. Its signed `thesis.ended` webhook reaches
   Nihility, which verifies the signature, records the event once, answers, and then messages her:
   *Proven wrong: a reason you hold has ended*, with a link to the sources and to who still holds.
6. She opens the reason: 19 of 42 backers are still long, and of those, how many have another live
   reason and how many have none. She decides what to do. Nihility never tells her.
7. **If Centaur reopens it**, the next daily read sees live again and sends a follow-up. Both events
   stay in the public record.

## What you get told, and when

Two kinds of message, and the holder sets the second one on the Alerts page.

| Message | When it arrives | What the holder controls |
|---|---|---|
| Reason ended (proven wrong, played out, target hit, expired) | at once: the moment Centaur's webhook arrives, or the next daily read if it was missed | nothing: this is the product |
| Reason reads live again | at once, after the daily read sees it | nothing |
| **The round-up** | one message at the hour the holder picks, in their own time zone | the hour; the mode; each section below |

The round-up holds only what is new, in this order, and is not sent at all when every part is empty:

| Section | In it when | Switch |
|---|---|---|
| Backers leaving | traders on a held reason's side fell by a quarter and by at least 2 in a day | on or off |
| What moved on your reasons | a held reason's backers, or traders still on its side, changed by 2 or more since the holder was last told | mode: *when something changed* |
| Your reasons this week | it is Monday in the holder's time zone | mode: *Mondays* |
| Moves by traders you follow | a followed trader opened, added to, trimmed or closed a position | on or off |
| Look again | the date the holder set on their own note | clearing the date |

Small wiggles never send anything: the baseline moves only when the holder is told, so a slow
drift of one trader a day adds up and is reported once it reaches two. A round-up goes out at most
once a day, a quiet day sets nothing off later that day, and every queued item is sent once.
A short-term end does not alert someone who adopted the reason for the long term; equal or longer
does.

## Without Centaur, there is no Nihility

| Nihility needs | Why only Centaur gives it | Without it |
|---|---|---|
| Reasons tied to positions | theses with backers and each backer's `holding` | opinions with nothing at stake |
| A neutral end to a reason | `wrongIf` and target levels, silence windows, two agreeing checks with `end.check.citations` | our own model guessing |
| The opposing case | `debate.counterpartIds` and `crux` per asset | a one-sided feed |
| A push when a reason ends | `thesis.ended` webhooks | polling and diffing every thesis |
| Who still holds after being wrong | backer `holding` joined with live theses on the same side | no public source carries both |
| Where traders got in and how they stand | `positions/open` with entry, mark and open return | a price feed and no positions |
| What a trader did today | `events` (open, add, reduce, close) and `traders/stats` | scraping posts |

## How a verdict is decided

Every number on screen is either Centaur's published state or arithmetic on it. For a reason on
side S that ended as invalidated:

```
still            = backers whose holding.direction == S
other_live       = still ∩ traders counting on any live reason on the same asset and side S
no_live_reason   = still − other_live
```

The card shows all three; the headline uses `no_live_reason`. Backers leaving is arithmetic too:

```
weakening  ⇔  before − now ≥ 2  and  (before − now) / before ≥ 0.25
```

where `before` and `now` are the backers holding side S at the last two daily reads. The
[backtest](docs/BACKTEST.md) replays this exact function over 30 days of history. Full rules,
including the timeline, time-frame badges and alerting, are in
[docs/DESIGN.md](docs/DESIGN.md#3-decision-rules-all-arithmetic-no-model).

## Architecture

```mermaid
flowchart TB
  subgraph Client["Browser"]
    direction LR
    UI["dashboard pages<br/>holdings · reason · trader · explore · alerts"]
    KEY["lib/client/store.ts<br/>random key, never a password"]
  end
  subgraph Server["Nihility server (Next.js on Vercel)"]
    direction LR
    API["app/api/*<br/>reads and profile routes"]
    HOOK["app/api/centaur/webhook<br/>verifies Centaur-Signature"]
    CRON["app/api/cron/daily<br/>re-read, queue warnings and moves"]
    HOURLY["app/api/cron/hourly<br/>round-ups at each holder's hour"]
    DELIVER["lib/deliver.ts<br/>one send per channel"]
    DB[("Postgres<br/>profiles · adoptions · snapshots · events")]
  end
  subgraph Centaur["Centaur API v2"]
    direction LR
    REST["assets · theses · positions · events · traders"]
    WH["thesis.ended webhook"]
  end
  subgraph Out["Delivery"]
    direction LR
    TG["Telegram bot"]
  end
  UI --> API
  KEY --> API
  API --> REST
  API --> DB
  WH --> HOOK
  HOOK --> DB
  CRON --> REST
  CRON --> DB
  HOURLY --> DB
  HOOK --> DELIVER
  HOURLY --> DELIVER
  DELIVER --> TG
```

The browser only talks to the Nihility server: the Centaur key, the webhook secret, the bot token
and the database URL live on the server and are imported only by `server-only` modules. Centaur
talks to the server through one signed webhook, and the server talks to people through
`lib/deliver.ts`, which sends each message on Telegram, email, or both.

### One end, from Centaur to a phone

```mermaid
sequenceDiagram
  participant C as Centaur
  participant W as /api/centaur/webhook
  participant D as Postgres
  participant T as Telegram
  C->>W: POST thesis.ended + Centaur-Signature
  W->>W: HMAC-SHA256 over the raw body, 300 s window
  W->>D: INSERT event ON CONFLICT (id) DO NOTHING
  W-->>C: 200 {ok: true}
  Note over W: the sends run after the response
  W->>D: adopters of this reason with a channel and no record yet
  W->>T: sendMessage per adopter
  W->>D: one notifications row per (event, holder)
```

### Components

| Part | File | Job |
|---|---|---|
| Centaur client | `web/lib/centaur/client.ts` | typed reads; cached an hour (a day for an asset's own name); keeps the last good answer and serves it when Centaur refuses or fails; the key never leaves the server |
| Rules | `web/lib/rules.ts` | every decision as a pure function: split, backers leaving, time frames, scoreboard, ticker parsing, fund aliases, the /why answer |
| Backtest | `web/lib/backtest.ts` | rebuilds who held a reason's side at each daily read from trade events, and replays the alert rule |
| Lookup | `web/lib/lookup.ts` | a ticker to an asset and its top live reason, for the bot |
| Reads | `web/lib/reads.ts` | composes Centaur reads into the views the pages need |
| Store | `web/lib/store.ts` | profiles, holdings, adoptions, notes, follows, settings, export, delete, the empty-profile janitor |
| Alerts | `web/lib/alerts.ts` | the daily read, end and reopen events, the queue of backers leaving, moves and reminders, and the round-up sender |
| Delivery | `web/lib/deliver.ts` | sends one message on every channel a holder has; succeeds if any channel delivered |
| Signature | `web/lib/signature.ts` | `Centaur-Signature` check, rotation-aware, constant-time compares |
| Telegram | `web/lib/telegram.ts` | bot calls, one-time link codes, HTML escaping |
| Client store | `web/lib/client/store.ts` | the visitor key, optimistic saves, every action waits for the key |

### HTTP surface

| Route | Method | What it does |
|---|---|---|
| `/api/assets/search?q=` | GET | assets by name or ticker; a fund ticker leads with the asset it tracks |
| `/api/assets/{id}` | GET | live and ended reasons, open positions, price summary |
| `/api/assets/{id}/split` | GET | the still-holding split for each ended reason on the asset |
| `/api/reasons/{id}` | GET | one reason with backers, the other side, timeline and split |
| `/api/reasons/{id}/snapshots` | GET | the daily record of a followed reason |
| `/api/traders/{id}` | GET | a trader's record, open positions and recent moves |
| `/api/traders/search?q=` | GET | traders by X handle, profile link or name |
| `/api/traders/{id}/reasons` | GET | a trader's live and ended reasons, proven wrong, still holding after, unanswered reads |
| `/api/explore?state=live\|ended\|moving&class=` | GET | market-wide reasons, recent ends, where traders piled in |
| `/api/scoreboard?assets=` | GET | traders by how their reasons ended |
| `/api/record` | GET | every end and reopen Nihility has seen |
| `/api/status` | GET | which services are configured, last webhook delivery, last daily run |
| `/api/me` | GET, POST | read the profile; make a key on first visit |
| `/api/me/holdings`, `/api/me/holdings/import` | POST, DELETE | add or remove a holding; import a list or broker CSV |
| `/api/me/adoptions` | POST, DELETE | "This is why I hold" |
| `/api/me/notes`, `/api/me/settings`, `/api/me/follows` | PUT, POST, DELETE | own reason, alert settings, followed traders |
| `/api/me/telegram`, `/api/me/telegram/test` | POST, DELETE | link code for the bot; a test message, one a minute |
| `/api/alert-preview` | GET | the newest real end alert, written by the bot's own message function, for the Holdings page |
| `/api/me/feedback` | POST | a holder's rating of a reason, or a missing reason on a holding, passed to Centaur; one per target a day |
| `/api/me/export` | GET, DELETE | download everything; delete everything |
| `/api/centaur/webhook` | POST | signed `thesis.ended` deliveries |
| `/api/telegram/webhook` | POST | the bot's updates, behind Telegram's secret header: `/why` and inline lookups in any chat, account commands in private |
| `/api/cron/daily` | GET | the daily read: snapshots, ends, reopens, and queued backers leaving, moves and reminders; behind the cron bearer |
| `/api/cron/hourly` | GET | sends each holder's round-up once their hour has come; behind the cron bearer |

### Data model

| Table | Holds |
|---|---|
| `profiles` | one row per browser key, stored as the SHA-256 of the key |
| `holdings`, `adoptions`, `notes`, `follows` | what a holder saved; each adoption also keeps what the holder was last told about it |
| `settings` | round-up mode, hour, time zone, the two switches, and the day of the last round-up |
| `telegram_chats`, `telegram_links` | linked chats and one-time link codes (an hour) |
| `snapshots` | per reason per day: state, backers, holders on the side |
| `events` | every end and reopen, keyed by Centaur's event id |
| `notifications` | one row per (event, holder): sent or the error |
| `pending` | backers leaving, followed moves and reminders waiting for a holder's round-up, each queued once |
| `trader_cursor` | how far each followed trader's moves have been read |
| `runs` | each daily job's summary |
| `email_subs` | one address per holder: confirmed or waiting, plus the token behind the unsubscribe link |
| `centaur_cache` | Centaur's last good answer per read (path and query, never the key), refreshed at most every 30 minutes |
| `feedback_sent` | one row per holder, target and day, so feedback to Centaur cannot be flooded |

## Where each rule is enforced

| Rule | Module | The test that covers it |
|---|---|---|
| The split always adds up | `web/lib/rules.ts` | `always adds up: still = other + none` |
| A both-sides reason has nobody "still on its side" | `web/lib/rules.ts` | `a both-sides thesis has nobody still on its side` |
| A short-term end does not alert a long-term holder | `web/lib/rules.ts` | `a short-term end does not alert a long-term holder; equal or longer does` |
| Backers leaving needs a real drop | `web/lib/rules.ts` | `warns only on a real drop in holders on the side` |
| Backers leaving is queued once per reason per day | `web/lib/alerts.ts` | `queues a warning once per reason per day, however often the job runs` |
| The backtest counts each backer once, on the side, while open | `web/lib/backtest.ts` | `counts each backer once, only on the reason's side, only while open` |
| A stale answer never reaches the daily job | `web/lib/centaur/client.ts` | `a fresh read (the daily job) never falls back and is never kept` |
| A bad request still fails, even with an answer kept | `web/lib/centaur/client.ts` | `still fails on a bad request, even with an answer kept` |
| Feedback reaches Centaur once per target a day | `web/app/api/me/feedback/route.ts` | `passes a rating on a reason to Centaur, once a day` |
| The sample alert is the bot's own message for a real end, escaped | `web/app/api/alert-preview/route.ts` | `is the bot's own message for the newest real end, escaped` |
| A sample alert renders without injected HTML | `web/lib/tg-parts.ts` | `keeps anything that is not a bold or an http(s) link as plain text` |
| The bot answers only its own commands in a group | `web/app/api/telegram/webhook/route.ts` | `answers /why in a group, addressed to us or to nobody, and stays out of other bots' commands` |
| Nothing but an end goes out before the holder's hour | `web/lib/alerts.ts` | `sends nothing at once: a warning waits for the holder's own hour` |
| A quiet day sends nothing | `web/lib/alerts.ts` | `sends nothing on a day with nothing new, and does not try again later that day` |
| A change must be at least two to be news | `web/lib/rules.ts` | `names what moved by at least two, and stays quiet on smaller wiggles` |
| An end is never repeated in a round-up | `web/lib/rules.ts` | `never repeats an end or reopen, and the first look is only a baseline` |
| A scoreboard share needs 5 ended reasons | `web/lib/rules.ts` | `tallies ends per trader and gives a share only at the minimum sample` |
| A failed send never stops the run | `web/lib/alerts.ts` | `records a failed send instead of throwing, so the run carries on` |
| A thesis title can never inject HTML into a message | `web/lib/rules.ts` | `an end message never carries raw HTML from the thesis title` |
| Only signed, fresh, untampered webhooks count | `web/lib/signature.ts` | `refuses unsigned, wrongly signed, stale and tampered deliveries` |
| A replayed end is recorded once | `web/app/api/centaur/webhook/route.ts` | `accepts a signed end, records it once and notifies after the response` |
| Every fund alias points at the right asset | `web/lib/rules.ts` | `every fund alias points at the asset it says it tracks` (live) |
| Empty profiles are dropped, saved ones never | `web/lib/store.ts` | `deletes only profiles older than the window with nothing stored under them` |

## Attack → answer

| Abuse or failure | Answer | Test |
|---|---|---|
| A post carries HTML or prompt text | rendered as React text; escaped in Telegram HTML; never passed to a model | `escapes the characters Telegram HTML parses` |
| Forged webhook delivery | `Centaur-Signature` verified on the raw body; unsigned or stale dropped | `refuses unsigned, wrongly signed, stale and tampered deliveries` |
| Replayed delivery | deduplicated on the event `id`, the primary key | `accepts a signed end, records it once and notifies after the response` |
| Someone calls the daily job | bearer checked in constant time; 401 otherwise | `refuses a missing or wrong bearer` |
| Oversized or broken request bodies | 8 KB cap (64 KB for import), 413 above it, 400 on bad JSON | `refuses a body over 64 KB`, `refuses a missing key, a bad key and broken JSON` |
| Unbounded lists | 30 holdings, 20 followed traders, 2,000-character notes | `stops at 30 holdings`, `caps follows at 20` |
| Someone floods Centaur's feedback through us | one rating per holder, target and day; only a holding can be reported missing | `reports a missing reason only on a holding, and only as missing` |
| Centaur rate-limits or revokes the key | cached reads serve the last good answer; the daily job reads fresh and fails loudly | `serves the kept answer when Centaur answers 429` |
| A reason reopens after an alert | the daily re-read sends a follow-up; both events stay in the record | `status changes` |
| "Still holding" read as "holding because of it" | the three-way split; the headline uses `no_live_reason` | `test_3_still_holding_after_invalidation_is_split_honestly` |
| API key reaches the browser | `server-only` modules; the browser calls `/api/*` only; the production bundle was searched and holds none | `web/scripts/check-all.sh` |
| Centaur changes a field Nihility reads | contract tests against the live API fail first | `open positions carry the fields the price panel reads` |

## Engineering decisions and the traps that taught me something

- **The verdict is borrowed, never computed.** Nihility could have scored reasons with a model. It
  does not: an end is Centaur's published end, with its citations, or nothing. Every verdict a
  holder sees can be checked against a public source, and none of them is ours.
- **"Still holding" is split three ways.** A backer still long after being proven wrong might hold
  for another live reason. Counting them as stubborn would be a lie, so the card separates
  *another live reason* from *no live reason left* and headlines only the second.
- **The webhook answers first and sends after.** Centaur gets its 200 as soon as the event is
  stored; the Telegram sends run after the response. Dedupe is the event id as a primary key, so a
  retry from Centaur is a no-op, and each send is one `notifications` row per (event, holder).
- **The daily re-read exists because webhooks only announce ends.** A reopen arrives as nothing.
  The daily job reads every adopted reason fresh, compares it with the last state, and turns a
  difference in either direction into an event. It also catches ends missed while the endpoint was
  down.
- **Trap: Centaur caps a reasons page at 50.** Asking for 60 returns a 422, and the first deploy of
  Explore showed an error for every visitor. The cap is in the client now, and a contract test asks
  for 51 and expects the refusal, so a change on Centaur's side shows up as a red test, not a broken
  page.
- **Trap: the trade-events read wants a full ISO datetime.** `startTime=2026-11-01` is refused;
  `2026-11-01T00:00:00.000Z` is accepted. The trader page failed on the first try in the browser
  walk. Pinned by `trade events need a full ISO datetime, not a bare date`.
- **Trap: an asset id from memory.** The first fund-alias table mapped ether to id 1027, which on
  Centaur is General Motors. The contract test that checks every alias name against the live
  directory caught it before it shipped; ether is 10.
- **Trap: a Postgres `date` read through JavaScript.** A review date of 15 Jan came back as 14 Jan:
  the driver turns `date` into a `Date` at local midnight, and the server runs in UTC while the
  owner sits at UTC+5:30. The column is read as `::text` now.
- **Trap: a cut-off answer read as data.** Reloading a page mid-request left a response whose body
  never finished; the helper turned the failed parse into `null` and a holding card crashed reading
  it. A cut-off body is now an error, retried on the next read. Pinned by
  `treats a body cut off mid-read as a failure, not as empty data`.
- **Trap: clicks before the key exists.** On a first visit the key request is in flight for a
  moment; an import clicked in that window went out without a key and failed. Every action now
  awaits the key, and the browser walk starts with exactly that click.
- **Trap: two quick settings changes.** Changing the round-up mode and then a switch disabled the switch
  while the first save ran, and the second tap was lost. Settings now show at once and save one
  after another, each from the latest choices.
- **Trap: Brevo refuses an empty headers object.** The confirmation email carries no unsubscribe
  headers, and sending `headers: {}` came back as "headers is blank" on the first live send, though
  every test passed: the fake accepted it. The field is now left out when empty, and the fake
  refuses a blank one the way the real API does, so the tests fail without the fix.
- **Trap: a digest with nothing new is spam.** The first version sent every holder a list of their
  reasons every morning, and running the job twice sent it twice. Now ends are instant, everything
  else waits for one round-up at the holder's own hour, a round-up with nothing new is not sent, and
  each holder gets at most one a day. Vercel's free plan runs each cron only once a day, so 24 daily
  crons, one per hour, call the sender, which checks "hour reached and not yet sent today" rather
  than "this exact hour", so a late run still delivers and a repeated run sends nothing.
- **Trap: a schedule that skipped 23 hours.** The hourly trigger first ran on GitHub Actions. Its
  log showed one scheduled run in a day: GitHub throttles schedules on quiet repositories. The 24
  Vercel crons now carry it, and the GitHub schedule stays as a backup.
- **Backers leaving has two floors.** A quarter of holders gone is meaningful on a reason with
  eight; one of four leaving is noise. It needs both a 25% drop and at least two traders.
- **Trap: an alert named for what we hoped it did.** It shipped as an "early warning" that came
  "before the reason ends". The backtest rebuilt every daily read for 1,936 reasons from trade
  events (checked: 1,470 of 1,470 live reasons match Centaur's own count today) and replayed the
  rule: it came before 1 of 41 reasons proven wrong and 4 of 13 that played out. Traders leave a
  reason that works to take profit. The alert is now called backers leaving and claims nothing
  more; the page with every case is [docs/BACKTEST.md](docs/BACKTEST.md).
- **Trap: the backtest found zero reasons.** Its first run finished cleanly with nothing in it: the
  per-asset reasons read names the asset once at the top, not on each reason, so every reason had
  no asset. The script now stops with an error when it finds nothing to replay.
- **Trap: an asset that Centaur retired.** On 15 Dec 2026 Centaur dropped asset 86 (the gold token
  our gold funds pointed at) and listed gold as asset 2047. A search cached for a day still offered
  the old one, and adding it failed with "No asset with that id". The live contract test caught
  the funds; they now point at 2047, and search results are cached for an hour, not a day.
- **Trap: counts that drifted between reloads.** The first account check capped how many ended
  reasons it read per asset. A new ending pushed an older one off that list, so the same account showed
  different counts from one day to the next, and a read that timed out was dropped without a trace.
  Every ended reason is read now, a failed read is retried once and then counted and shown, and a
  partial answer is never cached. Pinned by `retries a failed read once, and counts a reason Centaur
  never answered instead of dropping it quietly`.
- **Trap: inline lookups that could never arrive.** The bot's webhook was registered for
  `message` updates only, so Telegram would have dropped every inline query. `inline_query` is in
  the list now.
- **The browser key is the account.** No email, no password. The server stores the SHA-256 of the
  key, so a database leak does not hand out working keys. Moving devices is a restore link, and the
  key is cleared from the address bar after it is read.

## The app

| Page | What a holder does there |
|---|---|
| `/` | the landing |
| `/dashboard` | add holdings (search, paste or CSV), see the top live reason for each, your reasons with how many still hold, your own notes |
| `/dashboard/asset/{id}` | price now and both sides' entries, open long and short counts, every live and ended reason, "This is why I hold" |
| `/dashboard/reason/{id}` | the tripwire, Centaur's latest check, the end proof, the split, the timeline, the daily record, backers with returns, the other side, share |
| `/dashboard/check` | paste an X handle, a profile link or a name; opens the account |
| `/dashboard/trader/{id}` | a trader's reasons (live, proven wrong, still holding after), record, open positions and moves; follow; share card |
| `/dashboard/explore` | top live reasons by market, recent ends, where traders piled in this week |
| `/dashboard/ended` | reasons on your holdings that ended in 30 days, by outcome, with the split |
| `/dashboard/scoreboard` | traders by how their reasons ended; sort, floor, search |
| `/dashboard/alerts` | Telegram connect and test, when you hear (round-up hour and mode, backers leaving, followed moves), followed traders, restore link, export, delete |
| `/dashboard/record` | every end and reopen Nihility has seen |
| `/docs/*` | the pitch, design, evidence, backtest, build plan and checks |

## Security

- **Secrets stay on the server.** The Centaur key, webhook secret, bot token, cron bearer and
  database URL are read only in `server-only` modules. `web/scripts/check-all.sh` downloads the
  production JavaScript and searches it for each secret's prefix; the last run found 0.
- **Every inbound call is authenticated.** Centaur webhooks by HMAC signature with a 300-second
  window and rotation support; Telegram's webhook by its secret header; the daily job by a bearer;
  all compared in constant time.
- **Visitor keys are hashed at rest.** 32 random bytes in the browser; SHA-256 in the database.
- **Inputs are bounded and validated.** Body size caps, typed parsing with clear 4xx codes, list
  limits, rate limits on test messages.
- **Nothing a trader writes is trusted.** Thesis titles and post text are rendered as text and
  escaped for Telegram; nothing is passed to a model.
- **Data control.** Export everything as JSON or delete everything from the Alerts page; deletion
  cascades to every table.
- **Reporting.** Open a private security advisory on this repository, or message
  [@subheeksh](https://x.com/subheeksh).

## Limitations

- **Counts are "at least".** Hidden or muted traders and the 50-backer page cap can hide backers.
- **Reasons can reopen.** Centaur recomputes daily; Nihility says "ended as of <date>".
- **Daily, not live.** Theses, snapshots, backers leaving and followed moves are read once a day and
  wait for the holder's hour. Only ends arrive the moment Centaur sends them.
- **The round-up hour is approximate.** Vercel's free plan starts a cron somewhere within its hour;
  a late run still delivers, just after the hour.
- **History is partial before launch.** The detail read returns a subset of each backer's reasons
  (83 of 128 for the sample thesis), so the backfilled timeline is a lower bound.
- **Prices are Centaur's marks.** The price panel reads the mark on traders' open positions; an asset
  nobody holds shows no price.
- **Email comes from a free address.** Without a domain of our own, Brevo shows the sender on its
  brevosend.com domain and replies go to the real address. The first emails can land in spam until
  a reader marks them as not spam.
- **A kept answer can be old.** When Centaur refuses or fails, a page shows the last good answer,
  which can be hours old; the server log records when it was kept.
- **Some funds are not in Centaur's directory.** Common index, metal and crypto funds are mapped to
  the asset they track; any other unknown ticker is reported back as not found.
- **Empty profiles pile up for a while.** A profile is created the first time someone opens the
  app, before they add anything, so people who look and leave leave an empty one behind. On
  16 Dec 2026 the production database held 11 profiles, 9 of them empty. They hold no data, and the
  daily job deletes any profile that stays empty for 30 days (`web/scripts/profiles-audit.mjs`
  shows the count).

## Tech stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript 6 (strict) |
| UI | Tailwind CSS 4, Base UI components, Geist and Red Hat Mono, Recharts |
| State | Zustand in the browser |
| Data | Centaur API v2 (REST and webhooks) |
| Storage | Postgres (Neon serverless driver) |
| Jobs | Vercel Cron: the daily read, and 24 daily crons for round-ups (one per hour); GitHub Actions hourly as a backup |
| Delivery | Telegram Bot API |
| Tests | Vitest (unit, route, contract), Playwright on Firefox (browser walks), Python `unittest` (day-one checks) |
| Hosting | Vercel |

## Project layout

```
.
├── docs/                     pitch, design, evidence, build plan, README captures (docs/media)
├── experiments/              day-one checks against the live API, with their verbatim output
└── web/                      the app (Next.js)
    ├── app/
    │   ├── api/              28 routes: reads, profile, webhooks, cron
    │   ├── dashboard/        holdings, asset, reason, trader, explore, ended, scoreboard, alerts, record
    │   ├── docs/             the documents, served on the site
    │   └── email/            the page behind the unsubscribe link
    ├── components/
    │   ├── dash/             shell, reason parts, price panel, follow button
    │   └── ui/               base components
    ├── db/schema.sql         every table, applied by scripts/migrate.mjs
    ├── lib/                  rules, reads, store, alerts, delivery, Centaur and Telegram clients
    ├── public/               the landing
    ├── scripts/              migrations, checks, browser walks, production proofs
    └── tests/                unit and route tests; tests/contract runs against the live API
```

## Run it yourself

About ten minutes, and only a free Centaur key is needed to see every reason:

```bash
git clone https://github.com/subheeksh5599/Nihility.git
cd Nihility/web
npm install
cp .env.example .env.local     # paste a free key from app.centaur.io > Settings > API Keys
npm run dev                    # http://localhost:3000: the landing at /, the app at /dashboard
```

With only the key, every reason, asset, trader, explore and scoreboard page works, and Holdings
says the copy is read-only. To save holdings and reasons, add a Postgres URL (a free Neon database
works) as `DATABASE_URL` in `.env.local`, then create the tables once:

```bash
node --env-file=.env.local scripts/migrate.mjs
```

Telegram, email, the Centaur webhook and the jobs each switch on with their variables in
`.env.example`; each is optional.

| Command | What it runs |
|---|---|
| `npm test` | 201 unit and route tests (the 12 contract tests skip without a key) |
| `npm run test:contract` | 12 checks against the live Centaur API, including the bot's lookup (needs `CENTAUR_API_KEY`) |
| `npm run typecheck` | strict TypeScript over the whole app |
| `npm run build` | the production build |
| `python3 scripts/e2e_firefox.py [url]` | 13-step Firefox walk: landing links, add, adopt, reload, reason, every page; deletes its profile |
| `python3 scripts/e2e_v2.py [url]` | 14-step Firefox walk: import, fund tickers, own reason, trader, follow, settings, export, restore link on a phone, scoreboard, explore, check an account, delete |
| `bash scripts/smoke-v2.sh [url]` | API smoke for import, notes, settings, follows, explore, export and delete |
| `bash scripts/check-all.sh` | everything above against production, plus guards, the bundle secret search, three reads of one account's counts, and the database audit |
| `node --env-file=.env.local scripts/tg-proof.mjs info\|test\|end\|restore` | a real Telegram test message and a practice end through the signed webhook, then put back |
| `python3 -m unittest -v experiments/test_day_one.py` | the four day-one data checks |
| `node --env-file=.env.local scripts/backtest-warning.ts` then `node scripts/backtest-report.ts` | the backers-leaving backtest (about four minutes, about 2,800 reads) and its page, `docs/BACKTEST.md` |

## Configuration

| Variable | Used by | Notes |
|---|---|---|
| `CENTAUR_API_KEY` | every read | server only |
| `DATABASE_URL` | the store | Postgres connection string |
| `CENTAUR_WEBHOOK_SECRET` | the webhook | `CENTAUR_WEBHOOK_SECRET_PREVIOUS` is also accepted during a rotation |
| `CRON_SECRET` | the daily job | sent by Vercel Cron as a bearer |
| `TELEGRAM_BOT_TOKEN` | the bot | |
| `CRON_SECRET` (GitHub Actions secret) | `.github/workflows/hourly.yml` | the same value, so the backup hourly schedule can call `/api/cron/hourly` |
| `TELEGRAM_WEBHOOK_SECRET` | the bot's webhook | Telegram sends it as a header |
| `NIHILITY_SITE_URL` | links in messages and share cards | `https://nihility-app.vercel.app` in production |
| `BREVO_API_KEY`, `EMAIL_FROM` | email alerts (Brevo, verified sender) | unset: the Email panel stays hidden and nothing is sent |

None of them reach the browser.

## Deploy

```bash
vercel link                                  # the project root is web/
vercel env add CENTAUR_API_KEY production    # and the rest from the table above
node --env-file=.env.local scripts/migrate.mjs
vercel deploy --prod
curl -X POST https://<your-domain>/api/telegram/setup -H "Authorization: Bearer $CRON_SECRET"   # points the bot at the site, registers /why
```

Register `https://<your-domain>/api/centaur/webhook` with Centaur for `thesis.ended` and put its
signing secret in `CENTAUR_WEBHOOK_SECRET`. The cron schedule lives in `web/vercel.json`
(06:30 UTC). Pushes to `main` deploy to production.

## Tests

| Suite | File | Tests |
|---|---|---|
| Rules: split, time frames, escaping, scoreboard, tickers, fund aliases, backers leaving, round-up composition, the /why answer | `web/tests/rules.test.ts` | 32 |
| Routes: import, notes, settings (hour, time zone, mode), follows, feedback, search, explore, webhook, cron | `web/tests/routes.test.ts` | 53 |
| Daily read and round-ups: backers leaving, followed moves, reminders, quiet days, modes, both channels, janitor | `web/tests/alerts.test.ts` | 19 |
| Email: payload, conversion, confirm, unsubscribe | `web/tests/email.test.ts` | 31 |
| Webhook signatures against Centaur's published vectors | `web/tests/signature.test.ts` | 5 |
| Price formatting | `web/tests/price.test.ts` | 2 |
| The browser's API helper: errors, cut-off bodies, offline | `web/tests/client-api.test.ts` | 4 |
| Backtest: spans from events, holders per read, the replay, the summary | `web/tests/backtest.test.ts` | 14 |
| Centaur's last good answer: kept, served on refusal or outage, never to the daily job | `web/tests/centaur-cache.test.ts` | 11 |
| Telegram webhook: /why in private and groups, inline lookups, account commands kept private | `web/tests/telegram-webhook.test.ts` | 8 |
| The sample alert on Holdings: the bot's own message, parsed without injecting HTML | `web/tests/alert-preview.test.ts`, `web/tests/tg-parts.test.ts` | 7 |
| Check an account: handle parsing, which assets to scan, the counts, the share line, both routes, the retry and the unanswered count | `web/tests/check.test.ts` | 15 |
| **Unit and route total** | | **201** |
| Contract tests against the live Centaur API | `web/tests/contract/centaur.contract.test.ts` | 9 |
| The bot's /why lookup against the live API: a stock, a fund, an unknown ticker | `web/tests/contract/lookup.contract.test.ts` | 3 |
| Day-one data checks | `experiments/test_day_one.py` | 4 |
| Browser walks on Firefox, run against production | `web/scripts/e2e_firefox.py`, `web/scripts/e2e_v2.py` | 13 + 14 steps |

The route tests run the real handlers with Centaur, the database and Telegram replaced by in-memory
fakes; the contract tests are the other half, pinning the live API's shapes and limits so a change
there fails a test before it fails a page. Two of them caught real breakage during the build (the
50-per-page cap and the datetime format), and the alias test caught a wrong asset id before it
shipped.

## How the history was made

Many commits share a timestamp. The work was committed in small steps by a helper script, often
several at once, so the history reads as one change per commit rather than one per sitting. The
repository starts on 12 Dec 2026.

## Build plan

Ten steps, each with an acceptance line, all done, plus email alerts and check an account (both
done) and a **Later** list (broker sync, earnings calendar) in [docs/BUILD.md](docs/BUILD.md).

## Documentation

| File | What it holds |
|---|---|
| [docs/PITCH.md](docs/PITCH.md) | the full pitch: problem, features, why Centaur, demo, limits |
| [docs/DESIGN.md](docs/DESIGN.md) | data contract, screens, decision rules, threats, open checks |
| [docs/BUILD.md](docs/BUILD.md) | build steps, acceptance criteria, and what comes later |
| [docs/EVIDENCE.md](docs/EVIDENCE.md) | every figure with its source, and related products |
| [docs/BACKTEST.md](docs/BACKTEST.md) | the backers-leaving backtest: every case, the method and its limits |
| [experiments/README.md](experiments/README.md) | the day-one checks and their verbatim output |

## License

[MIT](LICENSE).
