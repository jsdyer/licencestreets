import functools, http.server, threading, shutil, os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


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
            t.select_option("#a", "2005")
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
            t.close()
        b.close()
    server.shutdown()


if __name__ == "__main__":
    run()
