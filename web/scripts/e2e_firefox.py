"""Firefox walk of the live site: landing links, docs, dashboard flow. Exits non-zero on any failed step."""
import os, sys, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

B = sys.argv[1] if len(sys.argv) > 1 else "https://nihility-app.vercel.app"
# screenshots of a failed step land here; set E2E_OUT to keep them somewhere else
OUT = Path(os.environ.get("E2E_OUT", Path(tempfile.gettempdir()) / "nihility-e2e")); OUT.mkdir(parents=True, exist_ok=True)
errors, steps = [], []

def step(name):
    steps.append(name); print("ok:", name)

with sync_playwright() as p:
    br = p.firefox.launch()
    pg = br.new_page(viewport={"width": 1440, "height": 900})
    pg.on("pageerror", lambda e: errors.append(f"pageerror {e}"))
    pg.on("console", lambda m: m.type == "error" and "favicon" not in m.text and "Image corrupt or truncated" not in m.text and errors.append(f"console {m.text}"))

    pg.goto(B + "/", wait_until="load", timeout=60000)
    hrefs = pg.eval_on_selector_all("a[href]", "as => [...new Set(as.map(a => a.getAttribute('href')))]")
    internal = [h for h in hrefs if h.startswith("/") and h != "/"]
    for h in internal:
        r = pg.request.get(B + h.split("#")[0])
        assert r.status == 200, f"{h} -> {r.status}"
    step(f"landing: {len(internal)} internal links all 200")

    pg.click(".hero-button-wrap a"); pg.wait_for_url("**/dashboard", timeout=30000)
    expect(pg.get_by_role("heading", name="Holdings")).to_be_visible(timeout=30000)
    step("hero button opens the dashboard")

    pg.get_by_label("Add a holding").fill("gold")
    pg.get_by_label("Search results").get_by_text("Gold", exact=True).first.wait_for(timeout=30000)
    pg.get_by_label("Search results").get_by_role("button", name="Add").first.click()
    try:
        pg.get_by_text("Pick your reason").first.wait_for(timeout=30000)
    except Exception:
        print("toasts:", pg.locator("[data-slot=toast], [role=alert], [role=status]").all_inner_texts())
        raise
    expect(pg.get_by_text("Pick your reason").first).to_be_visible(timeout=30000)
    step("search and add a holding")

    pg.get_by_text("Pick your reason").first.click()
    pg.wait_for_url("**/dashboard/asset/**", timeout=30000)
    pg.get_by_role("button", name="This is why I hold").first.click()
    expect(pg.get_by_role("button", name="Why I hold", exact=True).first).to_be_visible(timeout=30000)
    step("adopt a reason")

    pg.reload(wait_until="load")
    expect(pg.get_by_role("button", name="Why I hold", exact=True).first).to_be_visible(timeout=30000)
    step("adoption survives a reload")
    pg.screenshot(path=str(OUT / "asset.png"))

    pg.get_by_role("button", name="Open", exact=True).first.click()
    pg.wait_for_url("**/dashboard/reason/**", timeout=30000)
    expect(pg.get_by_text("Proven wrong if").first).to_be_visible(timeout=30000)
    expect(pg.get_by_role("button", name="Copy link")).to_be_visible()
    step("reason page with tripwire and share")
    pg.screenshot(path=str(OUT / "reason.png"), full_page=False)

    for path, text in [("/dashboard/ended", "Ended"), ("/dashboard/scoreboard", "Scoreboard"), ("/dashboard/alerts", "Alerts"), ("/dashboard/record", "Record"), ("/docs/design", "design")]:
        pg.goto(B + path, wait_until="load")
        expect(pg.get_by_role("heading").first).to_be_visible(timeout=30000)
        time.sleep(3)
        pg.screenshot(path=str(OUT / (path.strip("/").replace("/", "-") + ".png")))
        step(f"{path} renders")
    pg.goto(B + "/dashboard/alerts", wait_until="load")
    expect(pg.get_by_role("button", name="Connect Telegram")).to_be_visible(timeout=30000)
    step("Telegram connect is offered")
    key = pg.evaluate("localStorage.getItem('nihility-key')")
    r = pg.request.delete(B + "/api/me/export", headers={"x-nihility-key": key})
    assert r.ok, r.status
    step("cleaned up: the test profile is deleted")
    br.close()

print("\n".join(errors) or "no page errors")
sys.exit(1 if errors else 0)
