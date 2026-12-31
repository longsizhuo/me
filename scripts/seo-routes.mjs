import { readFile, writeFile, mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { esc, loadLocales } from "./geo.mjs";

import { SITE, routeIndexPolicy } from "../src/seo-policy.js";
const openinvest = JSON.parse(readFileSync(new URL("../src/i18n/openinvest.json", import.meta.url), "utf8"));
// Last verified public album labels; only used when the public list is
// temporarily unavailable during a build. Never include admin or photo keys.
const FALLBACK = [
  { slug: "2025-kwai", name: "2025 Kuaishou", description: "" },
  { slug: "2025-unsw", name: "2025 UNSW", description: "" },
  { slug: "2024-usyd-coding-fest", name: "2024 USYD Coding Fest", description: "" },
];
export function validAlbums(value) {
  if (!Array.isArray(value)) throw new Error("Album list is not an array");
  const seen = new Set();
  return value.map(({ slug, name, description }) => {
    if (typeof slug !== "string" || !/^[a-z0-9-]+$/.test(slug) ||
        slug === "admin" || seen.has(slug) || typeof name !== "string" || !name.trim() ||
        typeof description !== "string") throw new Error("Invalid public album metadata");
    seen.add(slug);
    return { slug, name, description };
  });
}

async function publicAlbums(request = fetch) {
  try {
    const res = await request(SITE + "/api/albums?lang=en", { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return validAlbums(await res.json());
  } catch (err) {
    console.warn("[SEO] Public album metadata temporarily unavailable; using verified snapshot:", err.message);
    return FALLBACK;
  }
}

const link = (path, text) => '<a href="' + esc(path) + '">' + esc(text) + "</a>";
const p = (text) => "<p>" + esc(text) + "</p>";
const h = (level, text) => "<h" + level + ">" + esc(text) + "</h" + level + ">";
const shell = (body) => '<div class="geo-shell">' + body + "</div>";
const section = (title, contents) => h(2, title) + contents.join("");
const alternates = [["zh-CN", "/"], ["en", "/en"], ["x-default", "/"]];
const homeNav = () => "<nav>" + [link("/", "中文"), link("/en", "English"), link("/album", "Album"), link("/tools", "Tools")].join(" · ") + "</nav>";

function englishShell(en) {
  return shell(h(1, "Sizhuo Long (Siz Long)") + p(en.hero.bio) + homeNav() +
    section(openinvest.name, [p(openinvest.en.description), link(openinvest.en.url, openinvest.en.visit), link(openinvest.repository, "GitHub")]) +
    section(en.about.title, [p(en.about.description)]) +
    section(en.experience.title, en.experience.items.map(e =>
      h(3, e.title + " · " + e.company) + p(e.date) + "<ul>" + e.points.map(v => "<li>" + esc(v) + "</li>").join("") + "</ul>")) +
    section(en.education.title, en.education.items.map(e => h(3, e.degree + " · " + e.university) + p(e.duration) + p(e.coursework))) +
    section(en.honors.title, en.honors.items.map(e => h(3, e.title) + p(e.issuer + " · " + e.date) + p(e.description))) +
    section(en.projects.title, en.projects.staticItems.map(e => "<h3>" + link(e.source_code_link, e.name) + "</h3>" + p(e.description))) +
    section(en.writing.title, [p(en.writing.description_prefix + " " + en.writing.xhs_label + " " + en.writing.description_middle + " " + en.writing.blog_label)]) +
    section(en.contact.title, [link("https://github.com/longsizhuo", "GitHub")]));
}

export function routePages(locales, albumData) {
  const { zh, en } = locales;
  const albums = validAlbums(albumData);
  const home = { path: "/", file: "index.html", canonical: "/", title: "龙思卓 (Sizhuo Long) | 快手前端工程师 · 个人主页", description: zh.hero.bio, lang: "zh-CN", home: true, indexed: true };
  const page = (path, title, description, body, opts = {}) => ({
    path, file: path.slice(1) + "/index.html", canonical: routeIndexPolicy(path).canonical?.slice(SITE.length) ?? null, title: title + " | Sizhuo Long",
    description, body: shell(body), lang: "en", indexed: true, ...opts,
  });
  return [
    home,
    { ...home, path: "/zh", file: "zh/index.html", indexed: false },
    { ...home, path: "/en", file: "en/index.html", canonical: "/en", title: "Sizhuo Long (Siz Long) | Frontend Engineer · Portfolio", description: en.hero.bio, lang: "en", body: englishShell(en) },
    page("/tools", en.tools.title, en.tools.videoToAscii.description,
      h(1, en.tools.title) + p(en.tools.subtitle) + h(2, en.tools.videoToAscii.name) +
      p(en.tools.videoToAscii.description) + homeNav()),
    page("/album", en.album.title, en.album.description,
      h(1, en.album.title) + p(en.album.description) +
      "<ul>" + albums.map(a => "<li>" + link("/album/" + a.slug, a.name) + (a.description ? p(a.description) : "") + "</li>").join("") + "</ul>" + homeNav()),
    ...albums.map(a => page("/album/" + a.slug, a.name + " · Photo Album", a.description || a.name + " — Photo album by Sizhuo Long.",
      h(1, a.name) + (a.description ? p(a.description) : p(en.album.description)) + link("/album", en.album.backToList) + homeNav())),
    page("/admin", "Administration", "Administration", h(1, "Administration"), { indexed: false, noindex: true, canonical: null }),
    page("/album/admin", "Album administration", "Album administration", h(1, "Album administration"), { indexed: false, noindex: true, canonical: null }),
    page("/album-fallback", "Photo Album", en.album.description, h(1, en.album.title) + link("/album", en.album.backToList), { file: "album-fallback.html", indexed: false, canonical: null }),
    page("/404", "Page not found", en.notFound.message, h(1, "404") + p(en.notFound.message) + homeNav(), { file: "404.html", indexed: false, noindex: true, canonical: null }),
  ];
}

export function makeHtml(template, route) {
  let html = template.replace(/<html lang="[^"]*"/, '<html lang="' + route.lang + '"')
    .replace(/<title>[\s\S]*?<\/title>/, () => "<title>" + esc(route.title) + "</title>")
    .replace(/<meta name="description" content="[^"]*">/, () => '<meta name="description" content="' + esc(route.description) + '">')
    .replace(/<meta property="(og|twitter):(title|description|url)" content="[^"]*">/g, (_, prefix, field) => {
      const value = field === "title" ? route.title : field === "description" ? route.description : SITE + (route.canonical ?? route.path);
      return '<meta property="' + prefix + ":" + field + '" content="' + esc(value) + '">';
    })
    .replace(/<meta property="og:locale" content="[^"]*">/, '<meta property="og:locale" content="' + (route.lang === "en" ? "en_US" : "zh_CN") + '">')
    .replace(/\s*<meta property="og:locale:alternate"[^>]*>/g, "")
    .replace(/\s*<link rel="(?:canonical|alternate)"[^>]*>/g, "");
  if (route.body) {
    if (!html.includes("<!--route-shell-start-->")) throw new Error("Missing route shell marker");
    html = html.replace(/<!--route-shell-start-->[\s\S]*?<!--route-shell-end-->/, () => route.body);
  } else {
    html = html.replace("<!--route-shell-start-->", "").replace("<!--route-shell-end-->", "");
    // The Chinese fallback remains the full existing résumé, with crawlable links.
    html = html.replace('<div class="geo-shell">', '<div class="geo-shell">' + homeNav());
  }
  if (!route.home) html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "");
  const head = [
    ...(route.canonical ? ['<link rel="canonical" href="' + SITE + route.canonical + '">'] : []),
    ...(route.home ? alternates.map(([lang, path]) => '<link rel="alternate" hreflang="' + lang + '" href="' + SITE + path + '">') : []),
    ...(route.noindex ? ['<meta name="robots" content="noindex">'] : []),
  ].join("\n");
  return html.replace("</head>", () => head + "\n</head>");
}

export function makeSitemap(pages) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    pages.filter(p => p.indexed).map(p => "  <url><loc>" + SITE + p.path + "</loc>" +
      (p.home ? alternates.map(([lang,path]) => '<xhtml:link rel="alternate" hreflang="' + lang + '" href="' + SITE + path + '"/>').join("") : "") + "</url>").join("\n") +
    "\n</urlset>\n";
}

// writeBundle operates on Vite's final hashed assets and the actual --outDir.
// Both the regular and CMS staging builds therefore get identical route HTML.
export function seoRoutes() {
  return {
    name: "route-seo",
    apply: "build",
    enforce: "post",
    async writeBundle({ dir }) {
      const template = await readFile(join(dir, "index.html"), "utf8");
      const pages = routePages(loadLocales(), await publicAlbums());
      for (const page of pages) {
        const target = join(dir, page.file);
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, makeHtml(template, page), "utf8");
      }
      await writeFile(join(dir, "sitemap.xml"), makeSitemap(pages), "utf8");
    },
  };
}
