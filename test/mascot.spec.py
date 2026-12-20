"""Check the installed Live2D runtime against the public model (requires CDN access).

Run python3 test/mascot.spec.py [build directory] after building the site.
"""
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

DIST = Path(sys.argv[1] if len(sys.argv) > 1 else "dist").resolve()


def serve(route):
    url = urlsplit(route.request.url)
    if url.hostname == "cdn.longsizhuo.com" and url.path.startswith("/live2d/") and route.request.method == "GET":
        return route.continue_()
    if url.hostname != "longsizhuo.com":
        return route.abort()
    if url.path.startswith("/api/"):
        return route.fulfill(json=[] if "photos" in url.path else {"friends": []})
    path = DIST / (url.path.lstrip("/") if url.path.startswith("/assets/") or url.path == "/github-profile.json" else "index.html")
    return route.fulfill(path=path)


def check(browser, mobile):
    width, height = (390, 844) if mobile else (1280, 825)
    page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=mobile, has_touch=mobile)
    page.route("**/*", serve)
    # Count rendered frames, not requestAnimationFrame callbacks from other effects.
    page.add_init_script("""window.drawn = 0;
        for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
          const clear = proto.clear;
          proto.clear = function (...args) {
            if (this.canvas.closest?.('.site-mascot')) window.drawn++;
            return clear.apply(this, args);
          };
        }""")

    def rate():
        start, count = page.evaluate("[performance.now(), drawn]")
        page.wait_for_timeout(1600)
        end, total = page.evaluate("[performance.now(), drawn]")
        return (total - count) * 1000 / (end - start)

    page.goto("https://longsizhuo.com/en", wait_until="domcontentloaded")
    page.wait_for_function("drawn > 15")
    page.wait_for_timeout(1500)
    idle = rate()
    assert 0 < idle <= 26, idle
    mascot = page.locator(".site-mascot")
    canvas = mascot.locator("canvas")
    for _ in range(4):
        canvas.tap() if mobile else canvas.click()
    assert "awake" in mascot.inner_text() or "poking" in mascot.inner_text()
    active = rate()
    assert 0 < active <= 63, active
    page.evaluate("document.querySelector('#openinvest').scrollIntoView({behavior:'instant'})")
    mascot.wait_for(state="hidden")
    page.wait_for_timeout(150)
    assert rate() == 0
    page.evaluate("scrollTo({top:0, behavior:'instant'})")
    mascot.wait_for(state="visible")
    assert rate() > 0
    if not mobile:
        canvas.hover()
        page.get_by_title("Rest", exact=True).click()
        rest = page.get_by_text("正在休息", exact=True).locator("..")
        rest.wait_for()
        assert rate() == 0
        rest.click()
        assert rate() > 0
    page.close()
    print(f"OK {width} × {height} idle {idle:.1f} fps, taps {active:.1f} fps, hidden 0 fps", flush=True)


with sync_playwright() as pw:
    chromium = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
    check(chromium, False)
    check(chromium, True)
    chromium.close()
