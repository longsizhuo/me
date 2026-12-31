import { test } from "node:test";
import assert from "node:assert/strict";
import { routeIndexPolicy } from "../src/seo-policy.js";
test("canonical alias, trailing slash normalization and error routes", () => {
  assert.equal(routeIndexPolicy("/zh/").canonical, "https://longsizhuo.com/");
  assert.equal(routeIndexPolicy("/en/").canonical, "https://longsizhuo.com/en");
  assert.equal(routeIndexPolicy("/album/2025-kwai/").canonical, "https://longsizhuo.com/album/2025-kwai");
  assert.equal(routeIndexPolicy("/album/admin").noindex, true);
  assert.equal(routeIndexPolicy("/missing/page").canonical, null);
  assert.equal(routeIndexPolicy("/album/foo/bar").noindex, true);
});
