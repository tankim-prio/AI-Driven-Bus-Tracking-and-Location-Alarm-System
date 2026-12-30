"""Opens the browser demo with internet access and prints a screenshot of the road map (IMG name data)."""
import base64
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    g = b.new_page(viewport=dict(width=390, height=844))
    errors = []
    g.on("pageerror", lambda e: errors.append(str(e)))
    g.goto("file:///" + __import__("os").path.abspath("apps/mobile/web/dist/index.html"))
    g.get_by_role("button", name="শিক্ষার্থী ডেমো").click()
    g.get_by_role("button", name="লগইন", exact=True).click()
    g.wait_for_timeout(12000)
    print("IMG web-map", base64.b64encode(g.screenshot(type="jpeg", quality=60)).decode())
    assert g.locator(".maplibregl-canvas").count() == 1 and not errors, errors
    b.close()
