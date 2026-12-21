import json
import functools, http.server, threading, shutil, os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


def check_bc(t, out, width):
    t.locator('nav[aria-label="Common uses"] a[href="./bc/"]').click()
    t.locator("#app").wait_for()
    assert t.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    # Verify the permanent reference edition even after other editions arrive.
    if t.input_value("#date") != "2026-12-16":
        t.select_option("#date", "2026-12-16")
        t.locator("#app").wait_for()
    assert "10,555" in t.inner_text("#edition")
    assert t.locator("#comparison strong").all_text_contents() == ["16", "24"]
    assert "393 of 428" in t.inner_text("#coverage")
    assert "earliest" in t.inner_text("#change-note")
    t.screenshot(path=str(out / f"bc-{width}.png"))
    t.select_option("#extent", "interior")
    t.locator("#plot circle.compared").first.click()
    assert t.input_value("#city") == "KELOWNA"
    assert t.input_value("#other") == "LANGLEY"
    t.fill("#city-query", "Langley")
    t.locator('#ranking button[aria-pressed=false]').filter(has_text="LANGLEY").first.click()
    t.select_option("#type", "Brewery")
    assert t.locator("#comparison strong").all_text_contents() == ["9", "21"]
    assert "245 of 253" in t.inner_text("#coverage")
    t.locator('a[href="#directory"]').click()
    assert "type=Brewery" in t.url
    t.select_option("#jurisdiction", "Langley - Township")
    t.fill("#query", "CAMP beer")
    assert "CAMP" not in t.url
    assert t.locator("#results article").count() == 1
    assert "Camp Beer Co." in t.inner_text("#results")
    with t.expect_download() as f:
        t.locator("#export").click()
    data = json.loads(f.value.path().read_bytes())
    assert data["published"] == "2026-12-16"
    assert data["rows"] == [
        ["308552", "Manufacturer", "Brewery", "Camp Beer Co.", "LANGLEY", "Langley - Township"]
    ]
    assert data["credit"] and data["source"] and len(data["columns"]) == 6
    t.locator("#results a").click()
    t.wait_for_function("document.querySelector('#query').value === '#308552'")
    assert "id=308552" in t.url
    t.reload()
    t.locator("#app").wait_for()
    assert t.locator("#results article").count() == 1
    assert "Camp Beer Co." in t.inner_text("#results")
    t.fill("#query", "#006903")
    t.wait_for_function("!location.hash.includes('id=308552')", timeout=4000)
    assert "Licence 006903" in t.inner_text("#results")
    t.fill("#query", "#999999")
    assert "Test-like source name" in t.inner_text("#results")
    t.fill("#query", "<img src=x>")
    assert t.locator("#results img").count() == 0
    assert t.locator("#export").is_disabled()
    t.locator("#show-all").click()
    assert t.locator("#results article").count() == 20
    t.locator("#more").click()
    assert t.locator("#results article").count() == 40
    t.select_option("#type", "Agent")
    assert t.locator("#plot circle").count() == 0
    assert "City not listed" in t.inner_text("#ranking")
    assert t.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    assert not t.inner_text("#error")


def run():
    out = root / "browser-checks"
    out.mkdir(exist_ok=True)
    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0),
        functools.partial(
            http.server.SimpleHTTPRequestHandler, directory=str(root / "dist")
        ),
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = os.getenv("LIVE_URL") or f"http://127.0.0.1:{server.server_port}/"
    with sync_playwright() as p:
        opts = {
            "executable_path": os.getenv("BROWSER") or shutil.which("google-chrome")
        }
        if os.getenv("LIVE_URL") and os.getenv("HTTPS_PROXY"):
            opts["proxy"] = {"server": os.environ["HTTPS_PROXY"]}
        b = p.chromium.launch(**opts)
        for width in [375, 1240]:
            t = b.new_page(
                viewport={"width": width, "height": 850}, ignore_https_errors=True
            )
            t.add_init_script(
                "Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true})"
            )
            t.route(
                "**/assets/tool-metrics.js*",
                lambda r: r.fulfill(
                    status=200, content_type="text/javascript", body=""
                ),
            )
            errors = []
            t.on("pageerror", lambda e: errors.append(str(e)))
            t.goto(url, wait_until="domcontentloaded", timeout=90000)
            t.set_default_timeout(40000)
            t.locator("#ready").wait_for()
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            t.screenshot(path=str(out / f"{width}.png"), full_page=True)
            t.get_by_role("button", name="MAIN ST", exact=True).click()
            t.locator("#title").filter(has_text="MAIN ST").wait_for()
            t.select_option("#a", "1998")
            t.select_option("#b", "2025")
            counts = [int(t.inner_text("#"+key+" strong").replace(",", ""))
                      for key in ("all", "first", "both", "second")]
            assert counts[0] == sum(counts[1:]) and counts[2] > 0
            t.click("#both")
            assert t.input_value("#filter") == "both"
            t.locator("#blocks h3 a").first.click()
            t.click("#return")
            assert t.input_value("#filter") == "both"
            assert t.locator("#blocks h3 a").first.evaluate("el => document.activeElement === el")
            t.click("#reset")
            t.click("#swap")
            assert t.input_value("#a") == "2025" and t.input_value("#b") == "1998"
            t.click("#swap")
            t.select_option("#target", "a")
            t.click('[data-year="2005"]')
            assert t.input_value("#a") == "2005" and t.input_value("#b") == "2025"
            t.locator("#blocks summary").first.click()
            t.locator("#blocks details[open] a").first.wait_for()
            assert "2005" in t.url
            t.locator("#blocks h3 a").first.click()
            assert t.locator("#blocks article").count() == 1
            assert t.input_value("#q").startswith("#")
            t.locator("#blocks details[open] a").first.wait_for()
            assert "id=MAIN+ST" in t.locator("#history").get_attribute("href")
            assert not errors, errors
            assert not t.locator("#error").inner_text()
            assert t.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            check_bc(t, out, width)
            assert not errors, errors
            t.close()
        b.close()
    server.shutdown()


if __name__ == "__main__":
    run()
