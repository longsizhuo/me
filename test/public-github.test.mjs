import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contributions, fetchPublicProfile, pinnedRepositories } from "../scripts/public-github.mjs";

const calendar = '<h2 id="js-contribution-activity-description">3,202 contributions\n in the last year</h2>';
const pin = (name) => `<li><div class="pinned-item-list-item-content"><a href="/${name}">repo</a></div></li>`;

test("Public profile preserves pin order and reads the annual total, including zero", () => {
  assert.deepEqual(pinnedRepositories(pin("team/hello-world") + pin("user/example")), [
    "team/hello-world",
    "user/example",
  ]);
  assert.equal(contributions(calendar), 3202);
  assert.equal(contributions(calendar.replace("3,202", "0")), 0);
  assert.throws(() => contributions("Rate limit exceeded"));
  assert.throws(() => pinnedRepositories(""));
  assert.throws(() => pinnedRepositories(pin("user/..")));
});

test("All requests are anonymous and the snapshot includes only public fields", async () => {
  const responses = {
    "/users/longsizhuo": { followers: 100, public_repos: 50, email: "not-for-export" },
    "/users/longsizhuo/contributions": calendar,
    "/longsizhuo": pin("team/demo"),
    "/repos/team/demo": {
      name: "demo",
      full_name: "team/demo",
      private: false,
      owner: { id: 42 },
      homepage: "javascript:alert(1)",
      stargazers_count: 12,
      forks_count: 3,
    },
    "/repos/team/demo/languages": { Python: 10, Java: 2 },
  };
  const request = async (url, options) => {
    assert.ok(["api.github.com", "github.com"].includes(new URL(url).hostname));
    assert.equal(new Headers(options.headers).get("Authorization"), null);
    const data = responses[new URL(url).pathname];
    return { ok: true, json: () => data, text: () => data };
  };
  const result = await fetchPublicProfile(request);
  assert.deepEqual(result.stats, { followers: 100, publicRepos: 50, contributions: 3202 });
  assert.equal(result.repos[0].homepageUrl, "");
  assert.ok(!JSON.stringify(result).includes("not-for-export"));
  responses["/repos/team/demo"].private = true;
  await assert.rejects(fetchPublicProfile(request), /public repo/);
  await assert.rejects(
    fetchPublicProfile(async () => ({ ok: false, status: 403 })),
    /403/,
  );
});

test("A cold build has a usable local profile without GraphQL or credentials", () => {
  const { stats, repos } = JSON.parse(readFileSync("src/content/github.json", "utf8"));
  assert.ok(repos.length && repos.every((repo) => repo.url.startsWith("https://github.com/")));
  assert.ok(["followers", "publicRepos", "contributions"].every((key) => Number.isInteger(stats[key])));
  for (const page of ["About", "Works"]) {
    const source = readFileSync(`src/components/${page}.tsx`, "utf8");
    assert.doesNotMatch(source, /VITE_GITHUB_TOKEN|@octokit|api\.github\.com|animate-pulse/);
  }
});
