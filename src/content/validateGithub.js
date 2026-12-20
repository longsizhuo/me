// The publisher and browser both reject incomplete or malformed snapshots.
const count = (value) => Number.isSafeInteger(value) && value >= 0;

function validHomepage(value) {
  if (value === "") return true;
  if (typeof value !== "string" || !value.startsWith("https://")) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

function validRepo(repo) {
  return typeof repo?.name === "string" && /^[\w.-]+$/.test(repo.name)
    && typeof repo.description === "string"
    && typeof repo.url === "string" && /^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/.test(repo.url)
    && repo.url.endsWith("/" + repo.name) && validHomepage(repo.homepageUrl)
    && typeof repo.avatar === "string" && repo.avatar.startsWith("https://avatars.githubusercontent.com/")
    && typeof repo.openGraphImageUrl === "string" && repo.openGraphImageUrl.startsWith("https://opengraph.githubassets.com/")
    && count(repo.stargazerCount) && count(repo.forkCount)
    && Array.isArray(repo.languages) && repo.languages.every((item) => typeof item === "string");
}

export function validProfile(data) {
  return typeof data?.updatedAt === "string" && Number.isFinite(Date.parse(data.updatedAt))
    && count(data.stats?.followers) && count(data.stats.publicRepos) && count(data.stats.contributions)
    && Array.isArray(data.repos) && data.repos.length > 0 && data.repos.length <= 6
    && data.repos.every(validRepo);
}
