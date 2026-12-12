# Day-one checks

Four read-only checks against the live Centaur API that decide whether Nihility can be built as
designed. They call only `GET` endpoints and need a free key.

```bash
cp .env.example .env            # then paste your key into .env
set -a; . ./.env; set +a
python3 -m unittest -v experiments/test_day_one.py
```

Without `CENTAUR_API_KEY` the four tests are skipped, not failed. Python 3.9+ standard library only.

| Test | Question | Result (12 Dec 2026) |
|---|---|---|
| `test_1_every_everyday_holding_has_live_reasons` | Do the things people actually hold have live reasons? | 12 of 12 holdings have live reasons; per-asset lists hit the default page of 15 for 10 of them |
| `test_2_a_thesis_carries_the_fields_the_card_needs` | Does one thesis carry everything a card shows? | yes, including each backer's `holding` |
| `test_3_still_holding_after_invalidation_is_split_honestly` | After a reason is proven wrong, who still holds, and why? | 29 invalidated theses, 248 backers: 120 still hold the same side, 77 of them back another live reason, 43 hold with no live reason left |
| `test_4_history_can_be_rebuilt_from_reason_post_dates` | Can the timeline start before launch? | yes, back to the first post (September for the sample thesis) |

## Verbatim output

```text
test_1_every_everyday_holding_has_live_reasons (experiments.test_day_one.DayOne) ...
  BTC      Bitcoin                  live=15 top_backers= 93 ended_30d=15 {'expired': 1, 'played_out': 4, 'invalidated': 10}
  ETH      Ethereum                 live=15 top_backers= 39 ended_30d= 9 {'played_out': 2, 'expired': 3, 'invalidated': 3, 'target_hit': 1}
  SOL      Solana                   live=15 top_backers= 14 ended_30d= 4 {'invalidated': 1, 'played_out': 1, 'expired': 2}
  NVDA     NVIDIA                   live=15 top_backers= 42 ended_30d=15 {'expired': 8, 'played_out': 4, 'invalidated': 3}
  TSLA     Tesla                    live=15 top_backers= 11 ended_30d= 2 {'invalidated': 1, 'expired': 1}
  AAPL     Apple                    live=15 top_backers= 10 ended_30d= 5 {'invalidated': 3, 'expired': 2}
  MSTR     MicroStrategy (Strategy) live=10 top_backers=  7 ended_30d= 4 {'played_out': 2, 'expired': 2}
  Gold     Gold                     live=15 top_backers= 23 ended_30d= 2 {'invalidated': 2}
  S&P 500  S&P 500                  live=15 top_backers= 64 ended_30d=15 {'played_out': 6, 'expired': 5, 'invalidated': 4}
  HYPE     Hyperliquid              live=15 top_backers= 22 ended_30d= 7 {'expired': 6, 'played_out': 1}
  AMZN     Amazon                   live=15 top_backers= 12 ended_30d= 4 {'expired': 2, 'invalidated': 2}
  COIN     Coinbase                 live= 9 top_backers=  4 ended_30d= 1 {'invalidated': 1}
ok
test_2_a_thesis_carries_the_fields_the_card_needs (experiments.test_day_one.DayOne) ...
  sample: "Hyperscaler AI spending keeps demand for NVIDIA's data-centre compute " backers=42
  wrongIf: 'Hyperscalers cut AI capex plans or NVIDIA reports or guides to decelerating data-centre demand.'
ok
test_3_still_holding_after_invalidation_is_split_honestly (experiments.test_day_one.DayOne) ...
  invalidated theses=29 backers=248 still_holding=120 with_other_live_reason=77 no_live_reason=43
  - 'Market hedging positioning signals capped downside for Bitcoin' ended 2026-12-03: 18/33 still long, 7 with no live reason
  - 'Extreme fear in Bitcoin sentiment is a contrarian buy signal' ended 2026-12-08: 11/18 still long, 5 with no live reason
  - "NVIDIA's selloff is an overreaction that reverses" ended 2026-12-05: 16/25 still long, 5 with no live reason
  - 'A positioning flush has marked the bottom in ETH' ended 2026-12-03: 8/10 still long, 4 with no live reason
  - "The CEO's personal scandal won't hurt NVIDIA's business, so sell" ended 2026-12-03: 13/26 still long, 4 with no live reason
ok
test_4_history_can_be_rebuilt_from_reason_post_dates (experiments.test_day_one.DayOne) ...
  'Leverage washout is over, so Bitcoin rebounds' first voiced 2026-09-12
  voices per month: {'2026-09': 6, '2026-10': 17, '2026-11': 31, '2026-12': 29}  (reasons returned 83 of 128)
ok

----------------------------------------------------------------------
Ran 4 tests in 100.941s

OK
```

## Reading the numbers

- `live=15` is the default page size of the per-asset read, so those assets have at least 15 live
  reasons.
- The split in test 3 is exact arithmetic: `still_holding = with_other_live_reason + no_live_reason`
  (the test asserts it).
- "Reasons returned 83 of 128" means the detail read returns a subset of each backer's reasons; the
  timeline is labelled "at least" for that reason.
- Figures move daily: theses are recomputed once a day and ended theses can reopen.
