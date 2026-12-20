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


def check_static(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    page.route("**/*", serve)
    paths = []
    page.on("request", lambda req: paths.append(urlsplit(req.url).path))
    page.goto("https://site.test/#openinvest")
    page.wait_for_function("document.querySelector('.oi-flight img')?.naturalWidth === 1152")
    assert not page.locator(".oi-eyes").count()
    assert not any("/wild-" in path or "/flight-" in path or "/drawing.worker-" in path for path in paths)
    page.keyboard.press("Shift+D")
    page.wait_for_function("document.querySelector('.oi-flight canvas').width > 300")
    page.keyboard.press("Escape")
    page.wait_for_function("document.querySelector('.oi-flight canvas').width === 0")
    page.close()
    print("OK reduced motion and static mesh")


def check_fallback(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    # Simulate a browser declining the AVIF source before fetching an image.
    page.add_init_script("""const set = Element.prototype.setAttribute;
        Element.prototype.setAttribute = function (key, value) {
            if (this instanceof HTMLSourceElement && value === 'image/avif') value = 'image/unsupported';
            return set.call(this, key, value);
        }""")
    page.route("**/*", serve)
    page.goto("https://site.test/#about")
    page.wait_for_selector(".oi-flight[data-follow]")
    assert not page.locator(".oi-trigger").is_visible()
    page.wait_for_function("""[...document.querySelectorAll('.oi-sky img')].every(
        img => img.currentSrc.endsWith('.webp') && img.naturalWidth === 1152)""")
    scroll(page, 0)
    page.wait_for_selector(".oi-eyes", state="visible")
    page.set_viewport_size({"width": 1126, "height": 900})
    scroll(page, 0)
    # The original WebP paper layer is one pixel wider than the photograph.
    page.wait_for_function("""[...document.querySelectorAll('.oi-sky img')].every(
        (img, i) => img.currentSrc.endsWith('.webp') && img.naturalWidth === [2061, 2060][i])""")
    page.wait_for_selector(".oi-eyes", state="visible")
    assert page.locator(".oi-eyes").count() == 1
    assert page.locator(".oi-trigger").is_visible()
    page.close()
    print("OK WebP fallback, direct links, reverse scroll and resize")


with sync_playwright() as playwright:
    chromium = playwright.chromium.launch(args=["--enable-unsafe-swiftshader"])
    for size in [(1126, 900, 2), (1440, 900, 1), (390, 844, 3)]:
        check(chromium, *size)
    check_static(chromium)
    check_fallback(chromium)
    chromium.close()
