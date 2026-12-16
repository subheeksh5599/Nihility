# Nihility: build plan

| Step | Ships | Accepted when | Status |
|---|---|---|---|
| 1 | Server read routes for assets, asset theses, thesis detail, trader stats | each route returns live data; the key never reaches the browser (checked in the network tab) | Done |
| 2 | Holdings and reason cards | typing BTC, NVDA, Gold shows live reasons with `wrongIf`, time frame, backers and the opposing reason | Done |
| 3 | Adopt a reason | an adopted reason survives a reload and shows on the holdings screen | Done |
| 4 | Ended view and the still-holding split | numbers on the card equal `experiments/` output for the same thesis on the same day | Done: Bitcoin 10 / 61 / 22 in the app and in `experiments/` |
| 5 | Webhook receiver for `thesis.created` / `thesis.ended` | a signed test delivery is accepted, a tampered one is refused, a repeated `id` is ignored | Done: signature vectors and dedupe on the event id; Centaur test delivery accepted |
| 6 | Telegram bot and round-up | a real adopted reason's end reaches a real phone | Done: a real phone received a test message and an end alert sent through the signed webhook path (13 Dec 2026) |
| 7 | Timeline | the backfilled series for a thesis matches `experiments/` test 4; daily snapshots append | Built: backfill from post dates on every reason page; snapshots began 12 Dec 2026 |
| 8 | Reason scoreboard and public record | every row links to the thesis and its end; reopens shown | Done: `/dashboard/record` and `/dashboard/scoreboard` |
| 9 | Share cards | each reason URL renders a preview card | Done: per-reason card at `/dashboard/reason/{id}/opengraph-image` |
| 10 | Tests, README update, deploy | test badge equals the runner total; live URL serves the same build as `main` | Done: 201 unit and route tests, 12 contract checks, two Firefox walks (13 + 14 steps), live URL from `main` |

## Email alerts

| Ships | Accepted when | Status |
|---|---|---|
| The same alerts as Telegram by email: a confirm link first, ends at once, the round-up at the holder's hour, one-click unsubscribe | a confirmed address gets a real round-up; the unsubscribe link stops them | Done. On 13 Dec 2026 a real inbox received the confirmation, a test and a round-up through Brevo; the one-click unsubscribe removed the address |

## Check an account

| Ships | Accepted when | Status |
|---|---|---|
| `/dashboard/check`: paste an X handle, link or name; the account page shows live reasons, proven wrong, and proven wrong but still holding, with a share card | the same account gives the same counts on every reload; a read Centaur does not answer is retried, then counted and shown, never dropped; the pages pass the production check | Done. On 16 Dec 2026 @TheLongInvest read 13 live, 8 proven wrong, 6 still holding on every reload; `web/tests/check.test.ts` adds 15 tests |

## Later

| Item | Ships | Accepted when | Status |
|---|---|---|---|
| Broker sync | Holdings read from a broker account | holdings match the account without typing | Planned; needs a paid aggregator. Paste a list or a broker CSV works today |
| Earnings calendar | Next report date per holding | dates match the company's investor page | Planned; needs an earnings data source |
