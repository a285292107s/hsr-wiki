import { readFileSync } from 'node:fs';

const routes = JSON.parse(readFileSync(new URL('./indexable-routes.json', import.meta.url), 'utf8'));

export function snapshotFile(route) {
  return route === '/' ? 'home.html' : `${route.slice(1)}.html`;
}

export const staticSnapshots = routes.map((href) => ({ href, file: snapshotFile(href) }));
