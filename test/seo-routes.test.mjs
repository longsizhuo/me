import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { geo, loadLocales } from "../scripts/geo.mjs";
import { routePages, makeHtml, makeSitemap, validAlbums } from "../scripts/seo-routes.mjs";

const template = geo().transformIndexHtml.handler(readFileSync("index.html", "utf8"));
const albums = [{ slug: "test-album", name: "A & B", description: "<photo>" }];
const pages = routePages(loadLocales(), albums);
const html = (path) => makeHtml(template, pages.find(p => p.path === path));
test("route HTML has distinct content, canonical and language", () => {
  assert.match(html("/"), /rel="canonical" href="https:\/\/longsizhuo.com\/"/);
  assert.match(html("/zh"), /rel="canonical" href="https:\/\/longsizhuo.com\/"/);
  assert.match(html("/en"), /<html lang="en"/);
  assert.match(html("/en"), /rel="canonical" href="https:\/\/longsizhuo.com\/en"/);
  assert.match(html("/en"), /<h1>Sizhuo Long \(Siz Long\)<\/h1>/);
  assert.match(html("/album"), /href="\/album\/test-album">A &amp; B/);
  assert.match(html("/album/test-album"), /<h1>A &amp; B<\/h1>/);
  assert.match(html("/album/test-album"), /&lt;photo&gt;/);
  assert.doesNotMatch(html("/album"), /application\/ld\+json|hreflang=|龙思卓 \(Sizhuo Long\)<\/h1>/);
  assert.match(html("/tools"), /Video to ASCII/);
  for (const page of pages) assert.doesNotMatch(html(page.path), /<!--route-shell-/);
});
test("sitemap includes only canonical public pages and valid albums", () => {
  const xml = makeSitemap(pages);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual(locs, ["/", "/en", "/tools", "/album", "/album/test-album"].map(p => "https://longsizhuo.com" + p));
  assert.match(html("/admin"), /name="robots" content="noindex"/);
  assert.match(html("/404"), /name="robots" content="noindex"/);
  assert.doesNotMatch(html("/album-fallback"), /rel="canonical"|name="robots"/);
});
test("album paths reject traversal, duplicates and administrative routes", () => {
  for (const slug of ["../secret", "admin", "a/b", "", "a%2Fb"]) {
    assert.throws(() => validAlbums([{slug, name: "X", description: ""}]));
  }
  assert.throws(() => validAlbums([...albums,...albums]));
});
