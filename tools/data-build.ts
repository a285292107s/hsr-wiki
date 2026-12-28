import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';

export function dataRevision(root: string): string {
  const hash = createHash('sha256');
  const files = readdirSync(join(root, 'cn'), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.split(sep).join('/'))
    .sort();
  for (const file of files) {
    const body = readFileSync(join(root, 'cn', file));
    hash.update(`cn/${file}\0${body.length}\0`).update(body);
  }
  return hash.digest('hex').slice(0, 20);
}

export function enumLabels(root: string) {
  const groups = ['properties', 'elements', 'paths'];
  return Object.fromEntries(groups.map((name) => {
    const file = `${name}.json`;
    const rows: { id: string; name: string }[] = JSON.parse(readFileSync(join(root, 'cn', file), 'utf8'));
    return [name, Object.fromEntries(rows.filter((r) => r.id && r.name)
      .map((r) => [name === 'properties' ? r.id : r.id.toLowerCase(), r.name]))];
  }));
}
