"""Day-one checks: does the live Centaur data carry what Nihility needs?

Run:  CENTAUR_API_KEY=... python3 -m unittest -v experiments/test_day_one.py
Every figure printed here comes from the live API at the time of the run.
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
import centaur  # noqa: E402

HOLDINGS = ["BTC", "ETH", "SOL", "NVDA", "TSLA", "AAPL", "MSTR", "Gold", "S&P 500", "HYPE", "AMZN", "COIN"]
SPLIT_ASSETS = ["BTC", "ETH", "NVDA", "S&P 500", "AAPL", "Gold", "AMZN", "TSLA", "SOL"]


@unittest.skipUnless(os.environ.get("CENTAUR_API_KEY"), "needs CENTAUR_API_KEY")
class DayOne(unittest.TestCase):
    def test_1_every_everyday_holding_has_live_reasons(self):
        missing = []
        print()
        for sym in HOLDINGS:
            aid, name = centaur.asset_id(sym)
            self.assertIsNotNone(aid, f"no asset for {sym}")
            live = centaur.asset_theses(aid)
            ended = centaur.asset_theses(aid, ended=True)
            reasons = {}
            for t in ended:
                k = (t.get("end") or {}).get("reason")
                reasons[k] = reasons.get(k, 0) + 1
            top = max([t.get("backerCount", 0) for t in live] or [0])
            print(f"  {sym:8} {name[:24]:24} live={len(live):2} top_backers={top:3} ended_30d={len(ended):2} {reasons}")
            if not live:
                missing.append(sym)
        self.assertEqual(missing, [], "holdings with no live reason")

    def test_2_a_thesis_carries_the_fields_the_card_needs(self):
        _, body = centaur.get("/theses", assetClass="stocks", limit=1)
        t = centaur.rows(body)[0]
        for field in ("title", "statement", "mustBeTrue", "wrongIf", "side", "status",
                      "horizon", "category", "importance", "backerCount", "debate", "end"):
            self.assertIn(field, t)
        backers = centaur.thesis_backers(t["id"])
        self.assertTrue(backers)
        for field in ("traderId", "traderName", "counts", "holding", "reasons", "weight"):
            self.assertIn(field, backers[0])
        print(f"\n  sample: {t['title'][:70]!r} backers={t['backerCount']}")
        print(f"  wrongIf: {t['wrongIf'][:110]!r}")

    def test_3_still_holding_after_invalidation_is_split_honestly(self):
        total = {"backers": 0, "still": 0, "otherLiveReason": 0, "noLiveReason": 0, "theses": 0}
        examples = []
        for sym in SPLIT_ASSETS:
            aid, _ = centaur.asset_id(sym)
            for row in centaur.still_holding_split(aid):
                total["theses"] += 1
                for k in ("backers", "still", "otherLiveReason", "noLiveReason"):
                    total[k] += row[k]
                if row["noLiveReason"]:
                    examples.append(row)
        print(f"\n  invalidated theses={total['theses']} backers={total['backers']} "
              f"still_holding={total['still']} with_other_live_reason={total['otherLiveReason']} "
              f"no_live_reason={total['noLiveReason']}")
        for row in sorted(examples, key=lambda r: -r["noLiveReason"])[:5]:
            print(f"  - {row['title'][:64]!r} ended {str(row['endedAt'])[:10]}: "
                  f"{row['still']}/{row['backers']} still {row['side']}, {row['noLiveReason']} with no live reason")
        self.assertGreater(total["theses"], 0)
        self.assertEqual(total["still"], total["otherLiveReason"] + total["noLiveReason"])

    def test_4_history_can_be_rebuilt_from_reason_post_dates(self):
        _, body = centaur.get("/theses", assetClass="crypto", limit=1)
        t = centaur.rows(body)[0]
        months, returned, total = centaur.voices_per_month(t["id"])
        print(f"\n  {t['title'][:70]!r} first voiced {t.get('firstVoicedAt', '')[:10]}")
        print(f"  voices per month: {months}  (reasons returned {returned} of {total})")
        self.assertGreaterEqual(len(months), 2, "need at least two months of history")


if __name__ == "__main__":
    unittest.main(verbosity=2)
