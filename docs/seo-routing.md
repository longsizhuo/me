# Personal site: static route SEO and HTTP status

The root and Chinese alias share one canonical URL; the English route serves
its own English content and canonical. Album and tool pages have independent
HTML, titles, descriptions and canonical URLs. The generated sitemap uses
only canonical public routes. Album labels come from the public read endpoint
with a bounded timeout; the fallback is the last verified three public albums.
Admin pages are excluded and retain their existing Access protection.

Vite generates route pages after bundling, including CMS builds that pass
--outDir. Do not copy a single generated index.html to every route.

The Caddy block for this host must serve the actual file before fallback.
Exact historical blog post URLs listed in seo-legacy-posts.txt were confirmed in the published GitHub Pages source (commit 6a45d9082552907c5a5e742fa48b43bed4eb65b7). Redirect only those paths to the same path on https://longsizhuo.github.io, preserving queries. Do not redirect unknown paths to the homepage. Other hosts and API routes are not changed. Configure these directives in
the existing http://longsizhuo.com block (retain root and cache policies):

```caddyfile
@album_detail path_regexp album_detail ^/album/[a-z0-9-]+/?$
@internal_html path /album-fallback.html /404.html
handle @internal_html {
    error 404
}
handle @album_detail {
    try_files {path}/index.html /album-fallback.html
    file_server
}
handle {
    try_files {path}/index.html {path} =404
    file_server
}
handle_errors 404 {
    rewrite * /404.html
    file_server
}
```

Direct missing routes/assets return HTTP 404; dynamic album routes still
work before a new album is included in a build. If the public album API
confirms a missing slug, the React route sets noindex. Temporary API errors
are not an instruction to remove a real album from search.

Deployment: build into a separate staging directory, validate generated
HTML/sitemap and existing asset URLs, then synchronize to the existing
dist directory (do not replace the mounted directory). Validate the complete
Caddy config before reloading, and verify root, locale, tools and album
routes plus genuine 404 responses. Do not modify other hosts, API or
authentication policies.
