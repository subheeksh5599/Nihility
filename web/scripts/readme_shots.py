"""README captures from production, written as webp to docs/media. Makes one profile and deletes it after."""
import time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

B = "https://nihility-app.vercel.app"
OUT = Path.home() / "Nihility/docs/media"; OUT.mkdir(parents=True, exist_ok=True)
TMP = Path.home() / ".hermes/cache/scratch/shots"; TMP.mkdir(parents=True, exist_ok=True)

def save(pg, name, full=False):
    png = TMP / f"{name}.png"
    pg.screenshot(path=str(png), full_page=full)
    Image.open(png).convert("RGB").save(OUT / f"{name}.webp", "WEBP", quality=82, method=6)
    print(name, Image.open(png).size)

with sync_playwright() as p:
    br = p.chromium.launch()
    pg = br.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    pg.goto(B + "/dashboard", wait_until="load")
    pg.get_by_text("Reasons you hold").wait_for(timeout=30000); time.sleep(2)
    pg.get_by_role("button", name="Paste a list or a broker CSV").click()
    pg.get_by_label("Tickers to import").fill("NVDA, BTC, VOO")
    pg.get_by_role("button", name="Import").click()
    pg.get_by_role("link", name="S&P 500", exact=True).wait_for(timeout=30000)
    pg.goto(B + "/dashboard/asset/822", wait_until="load")
    pg.get_by_text("Price now").wait_for(timeout=30000)
    pg.get_by_role("button", name="This is why I hold").first.click()
    pg.get_by_role("button", name="Why I hold", exact=True).first.wait_for(timeout=30000)
    time.sleep(1)
    save(pg, "asset")
    pg.goto(B + "/dashboard", wait_until="load")
    pg.get_by_text("still hold").first.wait_for(timeout=30000); time.sleep(4)
    pg.mouse.move(0, 0)
    save(pg, "holdings")
    pg.goto(B + "/dashboard/reason/7251", wait_until="load"); time.sleep(6)
    save(pg, "reason")
    pg.goto(B + "/dashboard/trader/2281", wait_until="load"); time.sleep(6)
    save(pg, "trader")
    pg.goto(B + "/dashboard/explore", wait_until="load"); time.sleep(6)
    save(pg, "explore")
    pg.goto(B + "/dashboard/ended", wait_until="load"); time.sleep(8)
    save(pg, "ended")
    key = pg.evaluate("localStorage.getItem('nihility-key')")
    print("cleanup", pg.request.delete(B + "/api/me/export", headers={"x-nihility-key": key}).status)
    br.close()
