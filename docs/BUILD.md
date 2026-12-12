# Nihility: build plan

| Step | Ships | Accepted when |
|---|---|---|
| 1 | Server read routes for assets, asset theses, thesis detail, trader stats | each route returns live data; the key never reaches the browser (checked in the network tab) |
| 2 | Holdings and reason cards | typing BTC, NVDA, Gold shows live reasons with `wrongIf`, time frame, backers and the opposing reason |
| 3 | Adopt a reason | an adopted reason survives a reload and shows on the holdings screen |
| 4 | Ended view and the still-holding split | numbers on the card equal `experiments/` output for the same thesis on the same day |
| 5 | Webhook receiver for `thesis.created` / `thesis.ended` | a signed test delivery is accepted, a tampered one is refused, a repeated `id` is ignored |
| 6 | Telegram bot and daily digest | a real adopted reason's end reaches a real phone |
| 7 | Timeline | the backfilled series for a thesis matches `experiments/` test 4; daily snapshots append |
| 8 | Reason scoreboard and public record | every row links to the thesis and its end; reopens shown |
| 9 | Share cards | each reason URL renders a preview card |
| 10 | Tests, README update, deploy | test badge equals the runner total; live URL serves the same build as `main` |
