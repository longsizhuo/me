import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { readProfile, updateProfile, githubProfile } from "../scripts/public-github.mjs";
import { validProfile } from "../src/content/validateGithub.js";

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), "me-github-refresh-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, "dist"));
  await writeFile(join(dir, "dist/index.html"), "existing page");
  return dir;
}

function requestFor(followers) {
  const responses = {
    "/users/longsizhuo": { followers, public_repos: 3 },
    "/users/longsizhuo/contributions": '<h2 id="js-contribution-activity-description">12 contributions in the last year</h2>',
    "/longsizhuo": '<div class="pinned-item-list-item-content"><a href="/example/project">project</a></div>',
    "/repos/example/project": {
      name: "project", full_name: "example/project", private: false, owner: { id: 42 },
      description: "A public repository", stargazers_count: 3, forks_count: 0,
    },
    "/repos/example/project/languages": { JavaScript: 178 },
  };
  return async (url) => {
    const body = responses[new URL(url).pathname];
    return { ok: true, json: () => body, text: () => body };
  };
}

test("Daily refresh updates only the public JSON and the next build's fallback", async (t) => {
  const dir = await setup(t);
  for (const followers of [3, 4]) {
    const fresh = await updateProfile(dir, requestFor(followers));
    assert.ok(validProfile(fresh));
    assert.equal(fresh.stats.followers, followers);
    assert.deepEqual(await readProfile(dir), fresh);
    assert.deepEqual(JSON.parse(await readFile(join(dir, "dist/github-profile.json"), "utf8")), fresh);
  }
  assert.deepEqual((await readdir(join(dir, "dist"))).sort(), ["github-profile.json", "index.html"]);
  assert.equal(await readFile(join(dir, "dist/index.html"), "utf8"), "existing page");
});

test("A rate limit or incomplete response keeps both last good copies", async (t) => {
  const dir = await setup(t);
  const original = await updateProfile(dir, requestFor(0));
  await assert.rejects(updateProfile(dir, async () => ({ ok: false, status: 403 })), /403/);
  await assert.rejects(updateProfile(dir, requestFor(-1)), /count/);
  assert.deepEqual(await readProfile(dir), original);
  assert.deepEqual(JSON.parse(await readFile(join(dir, "dist/github-profile.json"), "utf8")), original);
  assert.equal(validProfile({ ...original, repos: [] }), false);
  assert.equal(validProfile({ ...original, repos: [{ ...original.repos[0], homepageUrl: "javascript:alert(1)" }] }), false);
});

test("Corrupt caches fall back to the checked-in snapshot, new builds emit a same-origin copy", async (t) => {
  const dir = await setup(t);
  const seed = JSON.parse(await readFile("src/content/github.json", "utf8"));
  for (const damaged of ["{", "null", '{"updatedAt":"2026-01-01"}']) {
    await writeFile(join(dir, ".github-profile.local"), damaged);
    assert.deepEqual(await readProfile(dir), seed);
  }
  const plugin = githubProfile();
  let emitted;
  await plugin.buildStart.call({ emitFile: (asset) => { emitted = asset; } });
  assert.equal(emitted.fileName, "github-profile.json");
  assert.ok(validProfile(JSON.parse(emitted.source)));
  assert.equal(plugin.load(join(process.cwd(), "src/content/github.json")), emitted.source);
});
