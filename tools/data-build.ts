import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { LOCALES } from '../src/lib/i18n/locales';
import { packGroupOf } from '../src/lib/i18n/pack-path';
import { hasTextToken, resolveTextTokens } from '../src/lib/i18n/text-ref';

export function dataRevision(root: string): string {
  const hash = createHash('sha256');
  for (const dir of ['cn', 'i18n']) {
    const files = readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.json'))
      .map((file) => file.split(sep).join('/'))
      .sort();
    for (const file of files) {
      const body = readFileSync(join(root, dir, file));
      hash.update(`${dir}/${file}\0${body.length}\0`).update(body);
    }
  }
  return hash.digest('hex').slice(0, 20);
}

export function enumLabels(root: string) {
  const groups = ['properties', 'elements', 'paths'];
  const sources = groups.map((name) => {
    const file = `${name}.json`;
    const rows: { id: string; name: string }[] = JSON.parse(readFileSync(join(root, 'cn', file), 'utf8'));
    return { name, rows, group: packGroupOf(file) };
  });
  return Object.fromEntries(LOCALES.map(({ code }) => {
    const tables = sources.map(({ name, rows, group }) => {
      const labels = hasTextToken(rows)
        ? resolveTextTokens(rows, JSON.parse(readFileSync(join(root, 'i18n', code, `${group}.json`), 'utf8')))
        : rows;
      return [name, Object.fromEntries(labels.filter((r) => r.id && r.name)
        .map((r) => [name === 'properties' ? r.id : r.id.toLowerCase(), r.name]))];
    });
    return [code, Object.fromEntries(tables)];
  }));
}
