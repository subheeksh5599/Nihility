# Nihility: the pitch

## In one sentence

A feed of traders' calls is something you have to keep opening; Nihility watches the one reason you
hold and messages you the day it ends.

Type what you own; Nihility shows the reasons traders with real money in give for holding it or
betting against it, lets you mark the one that is yours, and tells you the day it is proven wrong,
with the sources.

## The problem

People buy something for a reason and then stop checking the reason. The price tells them what
happened, not whether the reason still holds. The tools that try to fix this ask the user to write
the reason down first, and then a model reads the news and guesses whether it broke. Most people
never write the reason, and a model's guess is not evidence.

Meanwhile the traders who actually hold these positions state their reasons in public every day,
and nobody keeps score of whether those reasons survive.

## What Nihility does

1. **Reasons without writing.** For each holding, the live reasons traders give, each with what
   must be true, what would prove it wrong, the time frame, and how many traders back it.
2. **"This is why I hold."** One tap makes a reason yours. Alerts follow only the reasons you adopt.
3. **The other side, always.** Each card shows the strongest opposing reason and the question both
   sides argue about.
4. **Ended, with proof.** When a reason is proven wrong, hits its target, plays out or goes silent,
   the alert carries why, when, the original post and the sources the checks cited.
5. **Proven wrong, still holding.** For every reason that ended as invalidated: how many of its
   backers still hold, how many moved to another live reason, and how many hold with no live reason
   left.
6. **Timeline.** How support for a reason grew and faded, rebuilt from the dates of the posts that
   voiced it.
7. **Reason scoreboard.** Which traders' reasons tend to play out and which get proven wrong.
8. **You choose when.** One round-up at the hour you pick, sent only on days something changed; an instant message only when a reason you adopted ends
   or reopens.
9. **Public record.** Every reason Nihility flagged and what happened to it afterwards, reopens
   included, with a share card per reason.

## Why it only works on Centaur

| Nihility needs | Only Centaur gives | Without it |
|---|---|---|
| Reasons tied to real positions | theses with backers and each backer's `holding` | opinions with nothing at stake |
| A neutral end to a reason | `wrongIf` and target levels, silence windows, two agreeing checks with citations | our own model guessing from headlines |
| The other side of the argument | `debate` and `crux` per asset | a one-sided feed |
| A push when a reason ends | `thesis.ended` webhooks | polling and diffing every thesis |
| Who still holds after being wrong | backer `holding` plus live theses on the same side | nothing; no public source has both |

## Demo, first 30 seconds

1. Type NVDA, BTC, Gold.
2. NVDA card: "Hyperscaler AI spending keeps demand for NVIDIA's data-centre compute strong", its
   backers, the "proven wrong if" line, and the opposing reason.
3. Tap "This is why I hold".
4. BTC: a reason that ended as invalidated, the citations, and the split: still holding, moved to
   another reason, no live reason left.
5. The alert that reached a real tester's phone for a reason they adopted.

## What it is not

- Not trading advice and not a signal service. It places no trades.
- Not a copy of the traders' books. It shows reasons and whether they held up.
- Not a model judging the news. Every verdict is either Centaur's published end or arithmetic on
  Centaur's data.

## Known limits

- "Still holding" is a position, not a motive. The split separates traders who moved to another live
  reason from those who did not; the headline uses only the second group.
- An ended reason can reopen. Alerts say "ended as of <date>" and a reopen sends a follow-up.
- Counts are "at least": hidden or muted traders and the 50-backer page cap can hide some backers.
- Theses update daily, so Nihility is a daily product, not a tick-by-tick one.
