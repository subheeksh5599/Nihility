"""Screens of the v2 pages from a production build, in Firefox. Usage: shots_v2.py [base]"""
import sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

B = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3200"
OUT = Path.home() / ".hermes/work/nihility-site/_ref/v2"; OUT.mkdir(parents=True, exist_ok=True)
errors = []
with sync_playwright() as p:
    br = p.firefox.launch()
    for w, h, tag in [(1440, 900, "d"), (390, 844, "m")]:
        pg = br.new_page(viewport={"width": w, "height": h})
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.goto(B + "/dashboard", wait_until="load")
        pg.get_by_text("Reasons you hold").wait_for(timeout=30000); time.sleep(2)
        pg.get_by_text("Paste a list or a broker CSV").click()
        pg.get_by_label("Tickers to import").fill("NVDA, BTC")
        pg.get_by_role("button", name="Import").click()
        pg.get_by_role("button", name="Your own reason, in your words").first.wait_for(timeout=30000)
        pg.get_by_role("button", name="Your own reason, in your words").first.click()
        pg.get_by_label("Your own reason").fill("AI datacenter demand keeps growing")
        pg.get_by_role("button", name="Save").click()
        pg.get_by_text("AI datacenter demand keeps growing").first.wait_for(timeout=15000)
        time.sleep(3); pg.screenshot(path=str(OUT / f"{tag}-holdings.png"))
        for path in ["/dashboard/asset/822", "/dashboard/explore", "/dashboard/alerts"]:
            pg.goto(B + path, wait_until="load"); time.sleep(5)
            pg.screenshot(path=str(OUT / f"{tag}-{path.split('/')[-1]}.png"), full_page=(tag == "m" and "alerts" in path))
            sw = pg.evaluate("document.documentElement.scrollWidth")
            if sw > w: errors.append(f"{tag} {path} overflows: {sw}")
        pg.goto(B + "/dashboard/explore", wait_until="load")
        pg.get_by_role("tab", name="Piling in this week").click(); time.sleep(4)
        pg.screenshot(path=str(OUT / f"{tag}-moving.png"))
        pg.close()
    br.close()
print("\n".join(errors) or "no errors")
