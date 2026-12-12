"""Small read-only client for the Centaur REST API v2, used by the day-one checks.

The key is read from the CENTAUR_API_KEY environment variable and never printed.
"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://api.centaur.io/v2"


class MissingKey(RuntimeError):
    pass


def _key():
    key = os.environ.get("CENTAUR_API_KEY", "").strip()
    if not key:
        raise MissingKey("set CENTAUR_API_KEY (see .env.example)")
    return key


def get(path, **params):
    """GET a v2 path. Returns (status, body). Retries network errors, never HTTP errors."""
    query = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    url = f"{BASE}{path}" + (f"?{query}" if query else "")
    req = urllib.request.Request(url, headers={"x-api-key": _key(), "accept": "application/json"})
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=40) as resp:
                return resp.status, json.load(resp)
        except urllib.error.HTTPError as err:
            try:
                return err.code, json.load(err)
            except Exception:
                return err.code, {}
        except Exception as err:  # timeouts, TLS handshakes
            last = err
            time.sleep(3 * (attempt + 1))
    raise RuntimeError(f"network failure on {path}: {last}")


def rows(body):
    """The list inside a v2 envelope (`data.results`, `data.items`, ...)."""
    data = body.get("data", body)
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        for value in data.values():
            if isinstance(value, list):
                return value
    return []


def asset_id(search):
    status, body = get("/assets", search=search)
    found = rows(body)
    return (found[0]["id"], found[0]["name"]) if status == 200 and found else (None, None)


def asset_theses(aid, ended=False):
    return rows(get(f"/assets/{aid}/theses", state="ended" if ended else None)[1])


def thesis_backers(tid):
    _, body = get(f"/theses/{tid}", backerLimit=50)
    return ((body.get("data") or {}).get("backers") or {}).get("items", [])


def still_holding_split(aid):
    """For every invalidated thesis on an asset, split backers who still hold the same side
    into: holding with another live reason on that side, or holding with no live reason left."""
    live_counting = {"long": set(), "short": set()}
    for t in asset_theses(aid):
        if t.get("side") in live_counting:
            for b in thesis_backers(t["id"]):
                if b.get("counts"):
                    live_counting[t["side"]].add(b["traderId"])
    out = []
    for t in asset_theses(aid, ended=True):
        if (t.get("end") or {}).get("reason") != "invalidated" or t.get("side") not in live_counting:
            continue
        backers = thesis_backers(t["id"])
        still = [b for b in backers if (b.get("holding") or {}).get("direction") == t["side"]]
        other = [b for b in still if b["traderId"] in live_counting[t["side"]]]
        out.append({
            "title": t["title"],
            "side": t["side"],
            "endedAt": (t.get("end") or {}).get("at"),
            "backers": len(backers),
            "still": len(still),
            "otherLiveReason": len(other),
            "noLiveReason": len(still) - len(other),
        })
    return out


def voices_per_month(tid):
    """Rebuild a thesis's history from the post dates of its backers' reasons."""
    months = {}
    returned = total = 0
    for b in thesis_backers(tid):
        total += b.get("reasonsTotal", 0)
        for r in b.get("reasons", []):
            when = r.get("messageWrittenAt")
            if when:
                returned += 1
                months[when[:7]] = months.get(when[:7], 0) + 1
    return dict(sorted(months.items())), returned, total
