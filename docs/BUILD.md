# Nihility: build plan

| Step | Ships | Accepted when | Status |
|---|---|---|---|
| 1 | Server read routes for assets, asset theses, thesis detail, trader stats | each route returns live data; the key never reaches the browser (checked in the network tab) | Done |
| 2 | Holdings and reason cards | typing BTC, NVDA, Gold shows live reasons with `wrongIf`, time frame, backers and the opposing reason | Done |
| 3 | Adopt a reason | an adopted reason survives a reload and shows on the holdings screen | Done |
| 4 | Ended view and the still-holding split | numbers on the card equal `experiments/` output for the same thesis on the same day | Done: Bitcoin 10 / 61 / 22 in the app and in `experiments/` |
| 5 | Webhook receiver for `thesis.created` / `thesis.ended` | a signed test delivery is accepted, a tampered one is refused, a repeated `id` is ignored | Done: signature vectors and dedupe on the event id; Centaur test delivery accepted |
| 6 | Telegram bot and daily digest | a real adopted reason's end reaches a real phone | Done: a real phone received a test message and an end alert sent through the signed webhook path (13 Dec 2026) |
| 7 | Timeline | the backfilled series for a thesis matches `experiments/` test 4; daily snapshots append | Built: backfill from post dates on every reason page; snapshots began 12 Dec 2026 |
| 8 | Reason scoreboard and public record | every row links to the thesis and its end; reopens shown | Done: `/dashboard/record` and `/dashboard/scoreboard` |
| 9 | Share cards | each reason URL renders a preview card | Done: per-reason card at `/dashboard/reason/{id}/opengraph-image` |
| 10 | Tests, README update, deploy | test badge equals the runner total; live URL serves the same build as `main` | Done: 110 unit and route tests, 9 contract checks, two Firefox walks, live URL from `main` |

## Later

| Item | Ships | Accepted when | Status |
|---|---|---|---|
| Email alerts | The same alerts as Telegram by email: confirm link first, every alert and digest, one-click unsubscribe | a confirmed address gets a real end, an early warning and the digest; the unsubscribe link stops them | Planned. Code is in (`web/lib/email.ts`, `web/lib/deliver.ts`, `/api/me/email`, `/email/unsubscribe`) and switched off: the Email panel stays hidden until `BREVO_API_KEY` and `EMAIL_FROM` are set. Needs a sending account; a domain of our own would lift the spam risk |
| Broker sync | Holdings read from a broker account | holdings match the account without typing | Planned; needs a paid aggregator. Paste a list or a broker CSV works today |
| Earnings calendar | Next report date per holding | dates match the company's investor page | Planned; needs an earnings data source |
