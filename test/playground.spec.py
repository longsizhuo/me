"""Exercise the production build locally. Run after building with python3 test/playground.spec.py."""
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "dist"


def serve(route):
    url = urlsplit(route.request.url)
    if url.hostname == "cdn.longsizhuo.com" and "IMG_2862" in url.path:
        return route.fulfill(path=ROOT / "src/assets/IMG_2862.webp")
    if url.hostname != "longsizhuo.com":
        return route.abort()
    if url.path.startswith("/api/"):
        return route.fulfill(json=[] if "photos" in url.path else {"friends": []})
    asset = url.path.lstrip("/") if url.path.startswith("/assets/") or url.path == "/github-profile.json" else "index.html"
    return route.fulfill(path=DIST / asset)


def scroll(page, selector):
    page.evaluate("s => document.querySelector(s).scrollIntoView({behavior:'instant'})", selector)
    page.wait_for_timeout(200)


def launch(page, action, touch):
    for selector in [".play-trigger", f'[data-action="{action}"]']:
        if touch:
            page.tap(selector)
        else:
            page.click(selector)


def throw_piece(page, touch):
    point = page.evaluate("""() => {
        const pieces = [...document.querySelectorAll('.fall-piece')].sort((a,b) => b.offsetWidth-a.offsetWidth);
        for (const el of pieces) {
          const r=el.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
          if (document.elementFromPoint(x,y)?.closest('.fall-piece') === el) return [x,y];
        }
    }""")
    assert point, "No draggable piece"
    x, y = point
    if touch:
        session = page.context.new_cdp_session(page)

        def send(kind, points):
            session.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})

        send("touchStart", [{"x": x, "y": y}])
    else:
        page.mouse.move(x, y)
        page.mouse.down()
    for i in range(1, 9):
        if touch:
            send("touchMove", [{"x": x, "y": y - i * 31}])
        else:
            page.mouse.move(x, y - i * 31)
        page.wait_for_timeout(16)
    if touch:
        send("touchEnd", [])
    else:
        page.mouse.up()


def check_iris_light(page):
    # Look down so both upper irises are exposed. Compare the region just
    # under each brow with the lit outer iris, avoiding the moving pupil.
    page.evaluate("""() => {
        const b = document.querySelector('.oi-trigger').getBoundingClientRect();
        window.dispatchEvent(new PointerEvent('pointermove', {
          pointerType: 'pen', clientX: b.left + b.width * .505, clientY: b.bottom + 40
        }));
    }""")
    page.wait_for_timeout(300)
    samples = page.locator(".oi-eyes").evaluate("""eyes => {
        const plate = document.querySelector('.oi-flight canvas');
        const crop = document.createElement('canvas');
        crop.width = 200; crop.height = 56;
        const ctx = crop.getContext('2d');
        ctx.drawImage(plate, -941, -322, 2060, 763);
        ctx.drawImage(eyes, 0, 0, 200, 56);
        function brightness(x, y) {
          const data = ctx.getImageData(x - 1, y - 1, 3, 3).data;
          let total = 0;
          for (let i=0; i<data.length; i+=4) {
            total += .2126 * data[i] + .7152 * data[i+1] + .0722 * data[i+2];
          }
          return total / 9;
        }
        return [-1, 1].map(sign => [
          brightness(100 + sign * 52, 18), brightness(100 + sign * 69, 31)
        ]);
    }""")
    for shadow, iris in samples:
        assert iris > 60 and shadow < iris * .55, (shadow, iris)


def check(browser, width, height, touch=False):
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=touch, is_mobile=touch)
    page.route("**/*", serve)
    errors = []
    requests = []
    page.on("request", lambda r: requests.append(urlsplit(r.url)))
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.set_default_timeout(10000)
    page.goto("https://longsizhuo.com/" + ("zh" if touch else "en"))
    page.wait_for_selector(".play-trigger")
    # HTML preload tags alone cannot reveal eager imports of shared helpers.
    page.evaluate("document.fonts.ready")
    eager = ("vendor-three-", "Earth-", "Stars-", "flight-", "wild-", "drawing.worker-", "Lens-", "Gravity-", "Playground-")
    for url in requests:
        name = Path(url.path).name
        assert not name.startswith(eager), url
        assert not name.startswith("paper-") or name.startswith("paper-preview-"), url
        assert url.hostname not in ("fonts.googleapis.com", "fonts.gstatic.com"), url
    assert any("IMG_2862" in url.path for url in requests) == (width >= 900)
    assert any("inter-latin-wght-normal" in url.path for url in requests)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    launch(page, "owl", touch)
    page.wait_for_selector(".oi-eyes", state="visible")
    page.wait_for_timeout(850)
    sources = page.locator(".oi-sky img").evaluate_all("imgs => imgs.map(img => [img.currentSrc, img.naturalWidth])")
    assert len(sources) == 2
    for url, pixels in sources:
        assert url.endswith(".avif") and pixels == (1152 if touch else 2060), sources
    check_iris_light(page)
    if touch:
        page.tap(".oi-trigger")
    else:
        page.mouse.move(120, 240)
        page.wait_for_timeout(350)
        left = page.locator(".oi-eyes").evaluate("c=>c.toDataURL()")
        page.mouse.move(width - 90, 260, steps=28)
        page.wait_for_timeout(400)
        assert left != page.locator(".oi-eyes").evaluate("c=>c.toDataURL()")
        page.click(".oi-trigger")
    page.wait_for_selector("canvas.wing-volume", state="visible")
    page.wait_for_selector(".oi-eyes", state="visible")
    assert not page.locator(".MuiSnackbar-root").count()

    if touch:
        launch(page, "lens", touch)
        page.tap(".oi-sky")
    else:
        page.keyboard.press("Shift+D")
    page.wait_for_selector(".lens")
    page.wait_for_function("document.querySelector('.lens-col span').textContent !== '—'")
    assert page.locator("html[data-lens]").count()
    page.locator(".lens-tools button").click()
    page.wait_for_selector(".lens", state="detached")
    start = page.evaluate("scrollY")
    if touch:
        launch(page, "gravity", touch)
    else:
        page.keyboard.press("Shift+G")
    page.wait_for_selector(".fall-piece")
    assert page.locator(".fall-field").evaluate("el=>getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)'")
    assert 1 <= page.locator(".fall-piece").count() <= (19 if touch else 26)
    assert page.locator(".fall-piece.paper > *").evaluate(
        "e => getComputedStyle(e).objectFit === 'contain'"
    )
    page.wait_for_timeout(3600)
    throw_piece(page, touch)
    page.wait_for_timeout(250)
    assert not page.locator(".fall-field[data-held]").count()
    if touch:
        page.set_viewport_size({"width": height, "height": width})
        page.wait_for_timeout(200)
        page.set_viewport_size({"width": width, "height": height})
        page.tap(".fall-restore")
    else:
        page.keyboard.press("Escape")
    page.wait_for_selector(".fall-room", state="detached")
    assert abs(page.evaluate("scrollY") - start) < 2
    page.click(".play-trigger")
    page.wait_for_selector(".play-menu [role=menuitem]")
    assert page.locator(".play-menu [role=menuitem]").count() == 3
    assert not page.evaluate("Object.keys(localStorage).some(k=>k.startsWith('sizhuo.play.'))")
    assert not errors, errors
    page.close()
    print(f"PASS {width}×{height} · owl, inspector, physics, restore, three actions only", flush=True)


if __name__ == "__main__":
    with sync_playwright() as p:
        chromium = p.chromium.launch(args=["--enable-unsafe-swiftshader"])
        check(chromium, 1280, 800)
        check(chromium, 390, 844, True)
        chromium.close()
