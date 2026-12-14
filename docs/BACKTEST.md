# Backtest: does "backers leaving" come before an end?

Run on 2026-12-14 over 1936 reasons on 211 assets, with 2805 reads of Centaur's API.
The script and its raw output are in the repo: `web/scripts/backtest-warning.ts` and `web/data/warning-backtest.json`.

## Result

| Reasons | In the window | Could fire (2 or more backers on its side) | Fired | Rate | Median days from first alert to the end |
|---|---|---|---|---|---|
| proven wrong | 137 | 41 | 1 | 2.4% | 21 |
| played out or hit target | 76 | 13 | 4 | 30.8% | 14 |
| expired | 253 | 23 | 0 | 0% | n/a |
| live | 1470 | 328 | 3 | 0.9% | n/a |

**It does not predict failure.** The alert came before 1 of 41 reasons that were proven wrong (2.4%), against 4 of 13 that played out or hit their target (30.8%) and 0.9% of live reasons over the last 30 days. Traders leave a reason more often when it works and they take profit than when it breaks. So Nihility calls the alert **backers leaving** and says only that: traders closed or flipped. It never says the reason is failing.

The samples are small: only reasons where at least two backers held a position can fire at all, and most reasons are voiced by traders without a position on that asset.

## The rebuild is checked

For each of the 1470 live reasons, the number of backers on its side was rebuilt from trade events for the moment of the run and compared with the number Centaur's own thesis read reports. 1470 matched exactly; the largest difference was 0.

## Method

Reasons that ended in the 30 days before the run, replayed over their last 30 days before the end; live reasons over the last 30 days, as the control. At each daily read (06:30 UTC) the count is the reason's first 50 backers holding its side, rebuilt from Centaur's open and close events and current open positions. The warning fires when that count fell by a quarter and by 2 or more since the previous read, the rule the daily job runs. A reason is eligible once 2 or more backers held its side at some read.

## Limits

- Backers are the reason's backers today; someone who backed it earlier and was later removed is not counted.
- 0 reasons had more than 50 backers; like the daily job, only the first 50 are counted.
- 0 positions had an open but no close and are not open now; they are left out.

## Every time it fired

| Reason | Asset | Side | Outcome | First alert | Ended |
|---|---|---|---|---|---|
| [Recession fear and drawdowns are buying opportunities in the S&P 500](https://nihility-app.vercel.app/dashboard/reason/884) | SP500 | long | live | 2026-11-17 | still live |
| [Reaccelerating inflation forces more Fed hikes than US stocks price](https://nihility-app.vercel.app/dashboard/reason/7215) | SP500 | short | live | 2026-11-20 | still live |
| [Silver demand keeps outrunning supply, tightening the physical market](https://nihility-app.vercel.app/dashboard/reason/7275) | XAG | long | live | 2026-11-25 | still live |
| [Attacks on oil infrastructure cut supply and lift crude](https://nihility-app.vercel.app/dashboard/reason/717) | CL | long | played out or hit target | 2026-11-21 | 2026-12-03 |
| [Bitcoin's rally is wishful bagholder optimism and the bottom is not in](https://nihility-app.vercel.app/dashboard/reason/1050) | BTC | short | played out or hit target | 2026-12-01 | 2026-12-03 |
| [Complacency signals at Nasdaq 100 highs point to a pullback](https://nihility-app.vercel.app/dashboard/reason/3877) | QQQ | short | played out or hit target | 2026-11-17 | 2026-12-03 |
| [The selloff in US stocks is not finished and has further downside](https://nihility-app.vercel.app/dashboard/reason/4636) | SP500 | short | played out or hit target | 2026-11-20 | 2026-12-11 |
| [Fiscal-dominance liquidity lifts crypto more than the Nasdaq 100](https://nihility-app.vercel.app/dashboard/reason/1864) | QQQ | short | proven wrong | 2026-11-17 | 2026-12-08 |

## Run it again

```bash
cd web
node --env-file=.env.local scripts/backtest-warning.ts   # about four minutes, about 2,800 reads
node scripts/backtest-report.ts                          # rewrites this page from the JSON
```
