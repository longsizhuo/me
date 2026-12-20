#!/usr/bin/env python3
"""滚动到联系区，模拟地球模型加载失败，验证局部错误边界保留整页。

用法：在已有本地预览服务的情况下运行
    python3 test/error-boundary.spec.py http://localhost:4173/
"""
import sys

from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173/"


def check(url):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 1440, "height": 1000})
        # 只拦截场景文件。不要改动正在测试的源文件，也不依赖外部 CDN 返回 404。
        missing_models = []

        def missing(route):
            missing_models.append(route.request.url)
            route.fulfill(status=404, headers={"Access-Control-Allow-Origin": "*"}, body="missing")

        page.route("**/models/**/scene.glb", missing)
        page.goto(url, wait_until="domcontentloaded", timeout=60000)
        page.wait_for_selector("#contact", state="attached")
        with page.expect_event(
            "console",
            predicate=lambda msg: msg.type == "error" and "[ErrorBoundary:earth-canvas]" in msg.text,
            timeout=20000,
        ):
            # 地球画布是懒加载的，停在首屏不会触发请求。
            page.locator("#contact").evaluate(
                "el => el.parentElement.scrollIntoView({behavior: 'instant', block: 'center'})"
            )
        assert missing_models, "没有拦截到地球模型，检查场景路径是否变更"
        assert "Sizhuo Long" in page.locator("nav").inner_text(), "缺少导航品牌名"
        assert "Siz Long" in page.locator("h1").inner_text(), "缺少首屏姓名"
        assert page.locator("#contact").locator("..").locator("form").count() == 1, "缺少联系表单"
        browser.close()
        print("通过 ✓ 地球模型 404 由 earth-canvas 局部处理，导航、首屏、联系表单正常")


if __name__ == "__main__":
    check(URL)
