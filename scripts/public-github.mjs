// GitHub's REST user object does not include pins or a contribution calendar.
// Read those two public pages on the server. Visitors never need to contact
// the GitHub API, and a failed refresh cannot leave an empty loading state.
import { readFile, writeFile, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import { validProfile } from "../src/content/validateGithub.js";
import { fileURLToPath } from "node:url";

const username = "longsizhuo";
const source = fileURLToPath(new URL("../src/content/github.json", import.meta.url));
const root = fileURLToPath(new URL("../", import.meta.url));
const filename = "github-profile.json";

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("Invalid GitHub count");
  return value;
}

export function contributions(html) {
  const heading = html.match(/<h2\b[^>]*\bid="js-contribution-activity-description"[^>]*>([\s\S]*?)<\/h2>/i);
  const total = heading?.[1].replace(/<[^>]*>/g, " ").match(/^\s*([\d,]+)\s+contributions?\s+in the last year\s*$/i);
  if (!total) throw new Error("Missing annual contributions");
  return count(Number(total[1].replaceAll(",", "")));
}

export function pinnedRepositories(html) {
  const pins = [];
  for (const item of html.split(/class="pinned-item-list-item-content"/).slice(1, 7)) {
    const name = item.split("</li>", 1)[0].match(/\bhref="\/([\w-]+\/[\w.-]+)"/)?.[1];
    if (!name || /\/(?:\.|\.\.)$/.test(name)) throw new Error("Unrecognized public pin");
    pins.push(name);
  }
  if (!pins.length) throw new Error("No public pins found");
  return pins;
}

function safeHomepage(value) {
  if (!value || !URL.canParse(value)) return "";
  const url = new URL(value);
  return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
}

export async function fetchPublicProfile(request = fetch) {
  const signal = AbortSignal.timeout(12000);
  async function get(url, format = "json") {
    const res = await request(url, {
      signal,
      headers: { "User-Agent": "longsizhuo.com-public-profile", "Accept-Language": "en" },
    });
    if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
    return res[format]();
  }

  const [user, calendar, profile] = await Promise.all([
    get(`https://api.github.com/users/${username}`),
    get(`https://github.com/users/${username}/contributions`, "text"),
    get(`https://github.com/${username}`, "text"),
  ]);
  const stats = {
    followers: count(user.followers),
    publicRepos: count(user.public_repos),
    contributions: contributions(calendar),
  };
  const repos = [];
  for (const fullName of pinnedRepositories(profile)) {
    const api = `https://api.github.com/repos/${fullName}`;
    const repo = await get(api);
    if (repo.private !== false || repo.full_name !== fullName) throw new Error("Invalid public repo");
    const languages = await get(api + "/languages");
    repos.push({
      name: repo.name,
      description: repo.description ?? "",
      url: "https://github.com/" + fullName,
      homepageUrl: safeHomepage(repo.homepage),
      avatar: `https://avatars.githubusercontent.com/u/${count(repo.owner.id)}?s=160`,
      openGraphImageUrl: "https://opengraph.githubassets.com/1/" + fullName,
      stargazerCount: count(repo.stargazers_count),
      forkCount: count(repo.forks_count),
      languages: Object.keys(languages).slice(0, 3),
    });
  }
  return { updatedAt: new Date().toISOString(), stats, repos };
}

// Write on the same filesystem and rename only after every request succeeds.
// The private copy survives a clean dist/ and seeds future Vite/CMS builds.
async function replaceFile(path, contents) {
  const temp = path + "." + process.pid + ".tmp";
  try {
    await writeFile(temp, contents, { mode: 0o644, flag: "wx" });
    await rename(temp, path);
  } finally {
    await unlink(temp).catch(() => {});
  }
}

export async function updateProfile(directory = root, request = fetch) {
  const next = await fetchPublicProfile(request);
  if (!validProfile(next)) throw new Error("Refusing incomplete GitHub data");
  const data = JSON.stringify(next);
  await replaceFile(join(directory, ".github-profile.local"), data);
  await replaceFile(join(directory, "dist", filename), data);
  return next;
}

export async function readProfile(directory = root) {
  const cached = await readFile(join(directory, ".github-profile.local"), "utf8").then(JSON.parse).catch(() => null);
  return validProfile(cached) ? cached : JSON.parse(await readFile(source, "utf8"));
}

export function githubProfile() {
  let snapshot;
  return {
    name: "public-github-profile",
    enforce: "pre",
    apply: "build",
    async buildStart() {
      snapshot = JSON.stringify(await readProfile());
      this.emitFile({ type: "asset", fileName: filename, source: snapshot });
    },
    load(id) {
      return id === source ? snapshot : null;
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { updatedAt, repos } = await updateProfile();
  console.log(`Published GitHub profile at ${updatedAt} (${repos.length} public repositories pinned)`);
}
