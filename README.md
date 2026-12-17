<div align="center">

# NIHILITY

### Is the reason you own it still true?

[![Live](https://img.shields.io/badge/live-nihility--app.vercel.app-14151a)](https://nihility-app.vercel.app)
![Status](https://img.shields.io/badge/status-live-2ecc71)
[![Telegram](https://img.shields.io/badge/telegram-%40Nihility567__bot-2563eb)](https://t.me/Nihility567_bot)
![Email](https://img.shields.io/badge/email-alerts%20live-2ecc71)
![Unit tests](https://img.shields.io/badge/tests-202%20unit%20%2B%2012%20contract%20passing-2ecc71)
![Data](https://img.shields.io/badge/data-Centaur%20API%20v2-2563eb)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow)](LICENSE)

[![Open the app](https://img.shields.io/badge/open-the%20app-14151a)](https://nihility-app.vercel.app/dashboard)
[![Pitch](https://img.shields.io/badge/read-the%20pitch-14151a)](docs/PITCH.md)
[![Design](https://img.shields.io/badge/read-the%20design-14151a)](docs/DESIGN.md)
[![Checks](https://img.shields.io/badge/run-day--one%20checks-14151a)](experiments/README.md)
[![Evidence](https://img.shields.io/badge/see-the%20evidence-14151a)](docs/EVIDENCE.md)
[![Demo video](https://img.shields.io/badge/watch-the%20demo-c4302b)](https://youtu.be/s7Vz1dB6mYY)

<a href="https://youtu.be/s7Vz1dB6mYY"><img src="docs/media/demo-poster.png" alt="Nihility demo video" width="720"></a>

<sub><a href="https://youtu.be/s7Vz1dB6mYY">Nihility: is the reason you own it still true?</a> · on YouTube</sub>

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
| Demo video | Live | [on YouTube](https://youtu.be/s7Vz1dB6mYY); the clicks and narration are in [demo/CLICKS.md](demo/CLICKS.md) |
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

## Changed after the deadline

Submissions closed on 16 Dec 2026 at 23:59 UTC. The build that was live at that moment is commit
[`fad3f37`](https://github.com/subheeksh5599/Nihility/tree/fad3f37) (README at
[that commit](https://github.com/subheeksh5599/Nihility/blob/fad3f37/README.md)). Everything below came after, on
17 Dec 2026, from an outside audit of the live app, and is listed so nobody has to diff to find it.

| Change | Why | Commit |
|---|---|---|
| Centaur reason lists, reason details, Explore and Check an account are read at most 15 minutes old (was up to an hour) | A reason that ended at 06:12 UTC still read live for hours, and Explore and the reason page could show different backer counts | `048ddd1` |
| Check an account shows the time it was read ("As of HH:MM UTC") | So a count can be checked against Centaur at the same moment | `9b72a14` |
| "This is why I hold" also sits at the top of the reason page on phones | On a narrow screen it was below a long backer table | `9b72a14` |
| The adopt message says to connect Telegram when no channel is linked | It promised an alert the visitor could not yet receive | `9b72a14` |
| Alerts say "1 trader", not "1 traders", with a test (202 unit tests) | Grammar | `1cda32d` |
| README cut from 798 to about 360 lines; the run steps moved up from line 679; architecture, security, rules, traps and deploy moved to [docs/ENGINEERING.md](docs/ENGINEERING.md); two badges a reader could not reproduce from the repo removed; the demo length label removed | A builder should reach "Run it yourself" in the first screen | this commit |

No feature was added after the deadline.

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
- [Changed after the deadline](#changed-after-the-deadline)
- [The 20-second pitch](#the-20-second-pitch)
- [Run it yourself](#run-it-yourself)
- [Screenshots](#screenshots)
- [What Nihility is NOT](#what-nihility-is-not)
- [What it does](#what-it-does)
- [Check an account](#check-an-account)
- [Without Centaur, there is no Nihility](#without-centaur-there-is-no-nihility)
- [How a verdict is decided](#how-a-verdict-is-decided)
- [Limitations](#limitations)
- [Tests](#tests)
- [Documentation](#documentation)
- [License](#license)

Architecture, the alert schedule, security, every rule's location, the traps and the deploy steps are in [docs/ENGINEERING.md](docs/ENGINEERING.md).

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
| `npm test` | 202 unit and route tests (the 12 contract tests skip without a key) |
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

## Tests

| Suite | File | Tests |
|---|---|---|
| Rules: split, time frames, escaping, scoreboard, tickers, fund aliases, backers leaving, round-up composition, the /why answer, one-trader grammar | `web/tests/rules.test.ts` | 33 |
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
| **Unit and route total** | | **202** |
| Contract tests against the live Centaur API | `web/tests/contract/centaur.contract.test.ts` | 9 |
| The bot's /why lookup against the live API: a stock, a fund, an unknown ticker | `web/tests/contract/lookup.contract.test.ts` | 3 |
| Day-one data checks | `experiments/test_day_one.py` | 4 |
| Browser walks on Firefox, run against production | `web/scripts/e2e_firefox.py`, `web/scripts/e2e_v2.py` | 13 + 14 steps |

The route tests run the real handlers with Centaur, the database and Telegram replaced by in-memory
fakes; the contract tests are the other half, pinning the live API's shapes and limits so a change
there fails a test before it fails a page. Two of them caught real breakage during the build (the
50-per-page cap and the datetime format), and the alias test caught a wrong asset id before it
shipped.

## Documentation

| File | What it holds |
|---|---|
| [docs/ENGINEERING.md](docs/ENGINEERING.md) | architecture, alert schedule, HTTP surface, data model, where each rule lives, attack → answer, security, the traps, stack, layout, configuration, deploy, history |
| [docs/PITCH.md](docs/PITCH.md) | the full pitch: problem, features, why Centaur, demo, limits |
| [docs/DESIGN.md](docs/DESIGN.md) | data contract, screens, decision rules, threats, open checks |
| [docs/BUILD.md](docs/BUILD.md) | build steps, acceptance criteria, and what comes later |
| [docs/EVIDENCE.md](docs/EVIDENCE.md) | every figure with its source, and related products |
| [docs/BACKTEST.md](docs/BACKTEST.md) | the backers-leaving backtest: every case, the method and its limits |
| [experiments/README.md](experiments/README.md) | the day-one checks and their verbatim output |

## License

[MIT](LICENSE).
