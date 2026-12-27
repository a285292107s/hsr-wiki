import { readFileSync } from 'node:fs';

const registry = JSON.parse(readFileSync(new URL('./converter/languages.json', import.meta.url), 'utf8'));
export const LOCALES = registry.languages;
export const DEFAULT_LOCALE = registry.default;
export const STATIC_ROUTES = new Set(JSON.parse(readFileSync(new URL('./indexable-routes.json', import.meta.url), 'utf8')));

export function snapshotHref(route, locale) {
  if (locale === DEFAULT_LOCALE || !STATIC_ROUTES.has(route)) return route;
  return route === '/' ? `/${locale}` : `/${locale}${route}`;
}

export function snapshotFile(route, locale = DEFAULT_LOCALE) {
  const prefix = locale === DEFAULT_LOCALE ? '' : `${locale}/`;
  return `${prefix}${route === '/' ? 'home' : route.slice(1)}.html`;
}

export const staticSnapshots = LOCALES.flatMap(({ code }) => [...STATIC_ROUTES].map((route) => ({
  route, locale: code, href: snapshotHref(route, code), file: snapshotFile(route, code),
})));
