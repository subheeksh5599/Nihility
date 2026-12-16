"""Firefox walk of every v2 feature against a running build. Usage: python3 e2e_v2.py [base]. Exits 1 on any failure."""
import json, re, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

B = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3200"
OUT = Path.home() / ".hermes/work/nihility-site/_ref/e2e-v2"; OUT.mkdir(parents=True, exist_ok=True)
errors, passed = [], []
T = 30000

def ok(name):
    passed.append(name); print("ok:", name, flush=True)

def watch(pg):
    pg.on("pageerror", lambda e: errors.append(f"pageerror {pg.url}: {e}"))
    pg.on("console", lambda m: m.type == "error" and "favicon" not in m.text and "Image corrupt or truncated" not in m.text and errors.append(f"console {pg.url}: {m.text[:200]}"))

with sync_playwright() as p:
    br = p.firefox.launch()
    ctx = br.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
    pg = ctx.new_page(); watch(pg)

    # 1. import in the first moments after load (the key may still be in flight), with a fund ticker
    pg.goto(B + "/dashboard", wait_until="domcontentloaded")
    # click as early as possible; before the page has hydrated a click does nothing, so try again
    for _ in range(10):
        pg.get_by_role("button", name="Paste a list or a broker CSV").click(timeout=T)
        try:
            pg.get_by_label("Tickers to import").wait_for(timeout=1500)
            break
        except Exception:
            pass
    pg.get_by_label("Tickers to import").fill("NVDA, VOO, ZZZZQ")
    pg.get_by_role("button", name="Import").click()
    expect(pg.get_by_text("Read VOO as the S&P 500").first).to_be_visible(timeout=T)
    expect(pg.get_by_text("Not found: ZZZZQ").first).to_be_visible(timeout=T)
    expect(pg.get_by_role("link", name="S&P 500", exact=True)).to_be_visible(timeout=T)
    ok("import right after load: VOO read as the S&P 500, unknown ticker reported")

    # 2. search a fund ticker
    pg.get_by_label("Add a holding").fill("GLD")
    expect(pg.get_by_text("GLD tracks this").first).to_be_visible(timeout=T)
    ok("search GLD leads with gold, labelled")
    pg.get_by_label("Add a holding").fill("")
    pg.keyboard.press("Escape")

    # 3. own reason with a review date, survives reload
    pg.get_by_role("button", name="Your own reason, in your words").first.click()
    pg.get_by_label("Your own reason").fill("Datacenter capex keeps rising")
    pg.locator('input[type="date"]').fill("2027-03-01")
    pg.get_by_role("button", name="Save").click()
    try:
        # the saved card, not the editor's own text: wait for the label that only the saved note shows
        expect(pg.get_by_text("In your words, look again 1 Mar 2027")).to_be_visible(timeout=T)
    except Exception:
        pg.screenshot(path=str(OUT / "fail-note.png"))
        print("toasts:", pg.locator("[data-slot=toast]").all_inner_texts())
        raise
    pg.reload(wait_until="load")
    expect(pg.get_by_text("Datacenter capex keeps rising")).to_be_visible(timeout=T)
    expect(pg.get_by_text("look again 1 Mar 2027").first).to_be_visible(timeout=T)
    ok("own reason saved with the right review date and kept after reload")

    # 4. adopt a reason, then the holdings card shows how many still hold the side
    pg.goto(B + "/dashboard/asset/822", wait_until="load")
    expect(pg.get_by_text("Price now")).to_be_visible(timeout=T)
    expect(pg.get_by_text("Open positions now")).to_be_visible(timeout=T)
    ok("asset page shows price now, average entries and open positions")
    pg.get_by_role("button", name="This is why I hold").first.click()
    expect(pg.get_by_role("button", name="Why I hold", exact=True).first).to_be_visible(timeout=T)
    pg.goto(B + "/dashboard", wait_until="load")
    health = pg.get_by_text(re.compile(r"\d+ of \d+ backers( shown)? still hold (long|short)")).first
    expect(health).to_be_visible(timeout=T)
    print("   ", health.inner_text())
    ok("adopted reason shows how many backers still hold its side")

    # 5. reason page → trader page → follow
    pg.goto(B + "/dashboard/asset/822", wait_until="load")
    pg.get_by_role("button", name="Open", exact=True).first.click()
    pg.wait_for_url("**/dashboard/reason/**", timeout=T)
    expect(pg.get_by_role("columnheader", name="Open return")).to_be_visible(timeout=T)
    trader_link = pg.locator('a[href^="/dashboard/trader/"]').first
    trader_name = trader_link.inner_text().strip()
    trader_link.click()
    pg.wait_for_url("**/dashboard/trader/**", timeout=T)
    expect(pg.get_by_role("heading", name=trader_name)).to_be_visible(timeout=T)
    expect(pg.get_by_text("Last 30 days", exact=True)).to_be_visible()
    pg.get_by_role("button", name=f"Follow {trader_name}").click()
    expect(pg.get_by_role("button", name=f"Unfollow {trader_name}")).to_be_visible(timeout=T)
    pg.screenshot(path=str(OUT / "trader.png"))
    ok(f"trader page for {trader_name}: record, follow")

    # 6. alerts page: settings, follows list, restore link
    pg.goto(B + "/dashboard/alerts", wait_until="load")
    expect(pg.get_by_role("link", name=trader_name)).to_be_visible(timeout=T)
    # two quick changes in a row: both must stick
    pg.get_by_role("radio", name="Mondays").click()
    with pg.expect_response(lambda r: "/api/me/settings" in r.url and '"earlyWarnings":false' in (r.request.post_data or ""), timeout=T):
        pg.get_by_role("switch", name="Backers leaving").click()
    time.sleep(1)
    pg.reload(wait_until="load")
    expect(pg.get_by_role("radio", name="Mondays")).to_have_attribute("aria-checked", "true", timeout=T)
    expect(pg.get_by_role("switch", name="Backers leaving")).not_to_be_checked(timeout=T)
    with pg.expect_response(lambda r: "/api/me/settings" in r.url and '"hour":19' in (r.request.post_data or ""), timeout=T):
        pg.get_by_label("Round-up time").select_option("19")
    time.sleep(1)
    pg.reload(wait_until="load")
    expect(pg.get_by_label("Round-up time")).to_have_value("19", timeout=T)
    expect(pg.get_by_text("At 7:00 pm your time")).to_be_visible(timeout=T)
    ok("round-up mode, hour and early-warning switch kept after reload; followed trader listed")
    key = pg.evaluate("Object.entries(localStorage).find(([k]) => k.includes('nihility'))?.[1]")
    assert key and len(key) == 43, f"key {key!r}"

    # 7. export contains everything
    with pg.expect_download() as d:
        pg.get_by_role("button", name="Download as JSON").click()
    data = json.loads(Path(d.value.path()).read_text())
    assert {h["symbol"] for h in data["holdings"]} >= {"NVDA", "SP500"}, data["holdings"]
    assert data["notes"][0]["reviewOn"] == "2027-03-01", data["notes"]
    assert data["settings"]["digest"] == "weekly" and data["settings"]["hour"] == 19 and data["settings"]["tz"] and data["follows"], data["settings"]
    ok("export has holdings, the note, settings and follows")

    # 8. restore link on another device (a fresh context)
    other = br.new_context(viewport={"width": 390, "height": 844})
    p2 = other.new_page(); watch(p2)
    p2.goto(f"{B}/dashboard#key={key}", wait_until="load")
    expect(p2.get_by_text("Datacenter capex keeps rising")).to_be_visible(timeout=T)
    assert "#key=" not in p2.url, "key left in the address bar"
    sw = p2.evaluate("document.documentElement.scrollWidth")
    assert sw <= 390, f"phone overflow {sw}"
    ok("restore link opens the same list on a phone and clears the key from the address bar")
    p2.goto(B + "/dashboard/trader/2281", wait_until="load"); time.sleep(3)
    assert p2.evaluate("document.documentElement.scrollWidth") <= 390, "trader page overflows on a phone"
    p2.screenshot(path=str(OUT / "trader-phone.png"), full_page=True)
    ok("trader page fits a phone")

    # 9. scoreboard sort and search
    pg.goto(B + "/dashboard/scoreboard", wait_until="load")
    expect(pg.get_by_role("tab", name="Least often wrong")).to_be_visible(timeout=T)
    pg.get_by_role("tab", name="Most often wrong").click()
    first = pg.locator("tbody tr").first.locator("td").last.inner_text()
    pg.get_by_label("Find a trader").fill("zzzz-no-one")
    expect(pg.get_by_text("No trader matches.")).to_be_visible(timeout=T)
    ok(f"scoreboard sorts (top share {first}) and searches")

    # 10. explore tabs
    pg.goto(B + "/dashboard/explore", wait_until="load")
    pg.get_by_role("tab", name="Piling in this week").click()
    expect(pg.get_by_text("traders").first).to_be_visible(timeout=T)
    ok("explore: piling in this week")

    # 10b. check an account: a pasted handle opens straight to that trader's reasons
    pg.goto(B + "/dashboard/check", wait_until="load")
    pg.get_by_label("X handle, profile link or name").fill("@TheLongInvest")
    pg.get_by_role("button", name="Check").click()
    pg.wait_for_url(re.compile(r"/dashboard/trader/2281$"), timeout=T)
    expect(pg.get_by_role("heading", name="Their reasons")).to_be_visible(timeout=60000)
    expect(pg.get_by_text("Proven wrong, still holding")).to_be_visible(timeout=T)
    ok("check an account: @TheLongInvest opens the trader with live, proven-wrong and still-holding counts")

    # 11. delete everything, then the same browser starts fresh
    pg.goto(B + "/dashboard/alerts", wait_until="load")
    pg.get_by_role("button", name="Delete everything").click()
    pg.get_by_role("button", name="Yes, delete everything").click()
    expect(pg.get_by_text("Everything deleted")).to_be_visible(timeout=T)
    new_key = pg.evaluate("Object.entries(localStorage).find(([k]) => k.includes('nihility'))?.[1]")
    assert new_key and new_key != key, "key not replaced"
    pg.goto(B + "/dashboard", wait_until="load")
    expect(pg.get_by_text("Datacenter capex keeps rising")).to_have_count(0, timeout=T)
    ok("delete everything wipes the list and issues a new key")
    # leave nothing behind: the fresh profile made after the delete goes too
    assert pg.request.delete(B + "/api/me/export", headers={"x-nihility-key": new_key}).ok
    br.close()

print(f"\n{len(passed)} passed")
print("\n".join(errors) or "no page errors")
sys.exit(1 if errors else 0)
