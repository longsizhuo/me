"""验证相册管理和浏览的真实点击。所有 API 请求均在浏览器内拦截，不写线上数据。

用法：python3 test/album-navigation.spec.py [构建目录]
"""
import sys
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

DIST = Path(sys.argv[1] if len(sys.argv) > 1 else "dist").resolve()
FILES = ["icon-192.webp", "icon-512.webp"]


def check(browser):
    album = {
        "slug": "test-album", "name": "Test album", "description": "",
        "photoCount": 0, "coverKey": None, "photos": [], "nextCursor": None,
    }
    writes = []
    errors = []

    def handle(route):
        req = route.request
        url = urlsplit(req.url)
        if url.hostname == "cdn.longsizhuo.com" and "/album/test-album/" in url.path:
            return route.fulfill(path=DIST / FILES[0])
        if url.hostname != "longsizhuo.com":
            return route.abort()
        if not url.path.startswith("/api/"):
            asset = url.path.lstrip("/") if url.path.startswith("/assets/") or url.path == "/github-profile.json" else "index.html"
            return route.fulfill(path=DIST / asset)
        if req.method != "GET":
            writes.append((req.method, url.path))
        if url.path == "/api/albums":
            return route.fulfill(json=[album])
        if url.path == "/api/albums/test-album":
            return route.fulfill(json=album)
        if url.path == "/api/photos/latest":
            return route.fulfill(json=[{**photo, "albumSlug": album["slug"]} for photo in album["photos"]])
        if req.method == "POST" and url.path == "/api/admin/albums/test-album/photos":
            body = req.post_data_buffer
            for field in (b'name="files"', b'name="widths"', b'name="heights"'):
                if not body or body.count(field) != len(FILES):
                    errors.append(f"missing multipart field {field!r}")
            uploaded = []
            for i, (file, size) in enumerate(zip(FILES, [192, 512]), 1):
                photo = {"key": f"album/test-album/{file}", "id": i, "w": size, "h": size}
                album["photos"].append(photo)
                uploaded.append({**photo, "file": file})
            album.update(photoCount=len(uploaded), coverKey=uploaded[0]["key"])
            return route.fulfill(json={"uploaded": uploaded, "failed": []})
        if req.method == "PATCH" and url.path == "/api/admin/albums/test-album":
            album["coverKey"] = req.post_data_json["coverKey"]
            return route.fulfill(json={"ok": True})
        return route.fulfill(json={"friends": []})

    page = browser.new_page(viewport={"width": 1128, "height": 880}, service_workers="block")
    page.route("**/*", handle)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("https://longsizhuo.com/admin?tab=album")
    # 保留 Playwright 的点击命中检查。透明画布覆盖按钮时，这里应该失败。
    page.get_by_role("button", name="Test album (0)").click()
    page.locator('input[type="file"]').set_input_files([DIST / name for name in FILES])
    page.get_by_role("button", name="Set cover", exact=True).wait_for()
    assert page.get_by_text("done", exact=True).count() == 2
    with page.expect_response(lambda r: r.request.method == "PATCH"):
        page.get_by_role("button", name="Set cover", exact=True).click()
    assert album["coverKey"].endswith(FILES[1])

    page.goto("https://longsizhuo.com/album")
    page.locator('a[href="/album/test-album"]').click()
    page.wait_for_url("**/album/test-album")
    page.locator("h1").filter(has_text="Test album").wait_for()
    page.goto("https://longsizhuo.com/zh#album")
    photos = page.locator("#album").locator("..").locator("img")
    photos.first.wait_for()
    assert photos.count() == 2
    page.wait_for_function("""[...document.querySelectorAll('[data-component="album"] img')]
        .every(img => img.complete && img.naturalWidth > 0)""")
    assert writes == [("POST", "/api/admin/albums/test-album/photos"), ("PATCH", "/api/admin/albums/test-album")]
    assert not errors, errors
    print("通过 ✓ 批量上传、封面设置、相册列表、详情和首页照片条")


if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch()
        check(chromium)
        chromium.close()
