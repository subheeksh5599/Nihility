# Nihility: evidence

Every figure in the README and the pitch, with where it came from. This is the one file that names
existing products, on purpose: a "nobody does this" claim needs the neighbours on the record.

## Live data (Centaur API v2, read 12 Dec 2026)

Reproduce with `experiments/test_day_one.py`; the verbatim output is in `experiments/README.md`.

| Claim | Figure | Check |
|---|---|---|
| Common holdings have live reasons | 12 of 12 tested | test 1 |
| Reasons end often enough for alerts | e.g. BTC, NVDA, S&P 500: 15 ended in 30 days each | test 1 |
| A thesis carries `mustBeTrue`, `wrongIf`, `debate`, `end` | yes | test 2 |
| Each backer carries a `holding` (position, direction, open date) | yes | test 2 |
| Still-holding split after invalidation | see test 3 output | test 3 |
| History can be rebuilt from reason post dates | see test 4 output | test 4 |

## Platform facts (Centaur docs)

| Fact | Source |
|---|---|
| Theses launched 2026-12-04 with REST, MCP and webhook support | https://docs.centaur.io/changelog |
| A thesis states `mustBeTrue` and `wrongIf`; ends as `invalidated`, `target_hit`, `expired` or `played_out` | https://docs.centaur.io/guides/rest/theses |
| A check ends a thesis only when a second, independent check agrees; `end.check.citations` lists sources | https://docs.centaur.io/guides/rest/theses |
| An ended thesis can read live again | https://docs.centaur.io/guides/rest/theses |
| A backer stops counting after taking the other side or fully exiting | https://docs.centaur.io/guides/rest/theses |
| Theses update once a day | https://docs.centaur.io/guides/rest/theses |
| `thesis.created` / `thesis.ended` webhooks on v2 endpoints | https://docs.centaur.io/changelog |
| Thesis text is untrusted social text; escape before display | https://docs.centaur.io/guides/rest/theses |

## Neighbours: the kinds of tools doing a related job

Checked 12 Dec 2026 from public product pages and open-source repositories.

| Kind of tool | What it does | The gap it leaves |
|---|---|---|
| Thesis scorers | You write the pillars of a thesis; a model scores filings and earnings against them, with citations | You write the reason; no one with a position backs it |
| News monitors | You write themes; a model reads the news and alerts when a story bears on them | User-written reason; a model judges the news |
| Rule checkers | You set numeric rules (margin above X); filings are checked against them over time | The rules are yours; no view of what people holding the stock think |
| "Why I own it" journals | A place to write the reason down and revisit it | Writing is required, and nothing tells you when the reason breaks |
| Community stories | Users publish a story and a fair value per stock; others follow them | Stories are not tied to verified positions, and nothing ends them |
| Self-hosted watchers | A script checks the news against a thesis file and labels the damage | User-written; you run it yourself |

What none of them do, and Nihility does:

1. No writing: the reasons come from traders already in the position.
2. Every reason shows how many people with money in back it, and who is still in.
3. The end of a reason is decided by price levels, silence or two agreeing checks with citations,
   not by a model reading news on the user's behalf.
4. "Proven wrong, still holding": the split in test 3.
