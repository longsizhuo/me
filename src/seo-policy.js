export const SITE = "https://longsizhuo.com";
export function normalizePath(pathname) {
  return pathname.replace(/\/+$/, "") || "/";
}
export function routeIndexPolicy(pathname) {
  const path = normalizePath(pathname);
  const home = path === "/" || path === "/zh" || path === "/en";
  const admin = path === "/admin" || path === "/album/admin";
  const albumDetail = /^\/album\/[a-z0-9-]+$/.test(path) && !admin;
  const publicRoute = home || path === "/tools" || path === "/album" || albumDetail;
  return {
    path, home, albumDetail,
    canonical: publicRoute ? SITE + (path === "/zh" ? "/" : path) : null,
    noindex: !publicRoute,
  };
}
