export const SITE: string;
export function normalizePath(pathname: string): string;
export function routeIndexPolicy(pathname: string): {
  path: string; home: boolean; albumDetail: boolean; canonical: string | null; noindex: boolean;
};
