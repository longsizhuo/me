"""Run with python3 test/openinvest-canvas.spec.py [build-directory] after a build."""

import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

build = Path(sys.argv[1] if len(sys.argv) > 1 else "dist").resolve()


def serve(route):
    url = urlsplit(route.request.url)
    if url.hostname != "site.test":
        return route.abort()
    if url.path.startswith("/api/"):
        return route.fulfill(json=[] if "photos" in url.path else {"friends": []})
    path = build / (url.path.lstrip("/") or "index.html")
    return route.fulfill(path=path) if path.is_file() else route.abort()


def scroll(page, offset):
    page.evaluate("""dy => window.scrollBy({
        top: document.querySelector('#openinvest').getBoundingClientRect().top - 69 + dy,
        behavior: 'instant'
    })""", offset)
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")


def check(browser, width, height, dpr):
    page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=dpr)
    page.route("**/*", serve)
    page.goto("https://site.test/#openinvest")
    page.wait_for_selector(".oi-sky > canvas")
    page.wait_for_function("performance.getEntriesByType('resource').some(r => r.name.includes('/assets/wild-'))")
    scroll(page, 0)
    plate = page.locator(".oi-flight > canvas:first-of-type")
    # A canvas state reset must not scale a 2060 x 763 image past the right and
    # bottom edges. Also check the centre so a completely blank frame fails.
    def check_frame():
        centre, right, bottom = plate.evaluate("""c => {
          const {width:w,height:h} = c;
          const ctx = c.getContext('2d');
          const opaque = (x,y,width,height) => ctx.getImageData(x,y,width,height).data
            .filter((value, i) => i % 4 === 3 && value > 80).length;
          return [opaque(w/2,h/2,1,1),opaque(w-1,0,1,h),opaque(0,h-1,w,1)];
        }""")
        assert centre and not right and not bottom, (width, height, dpr, centre, right, bottom)

    check_frame()
    plate.evaluate("c => { c.width = c.width; }")
    scroll(page, round(height * .15))
    scroll(page, 0)
    check_frame()
    plate.evaluate("c => { c.width = c.width; c.dispatchEvent(new Event('contextrestored')); }")
    scroll(page, 0)
    check_frame()
    page.close()
    print(f"OK {width} x {height} at {dpr}x")


with sync_playwright() as playwright:
    chromium = playwright.chromium.launch(args=["--enable-unsafe-swiftshader"])
    for size in [(1126, 900, 2), (1440, 900, 1), (390, 844, 3)]:
        check(chromium, *size)
    chromium.close()
