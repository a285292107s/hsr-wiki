import { readJson } from './helpers';

const firstId = (file: string, listKey?: string): string => {
  type Rows = { id: number | string }[];
  const data = readJson<Rows | Record<string, Rows>>(`public/data/cn/${file}`);
  const rows = Array.isArray(data) ? data : data[listKey ?? ''];
  if (!rows?.length) throw new Error(`缺少样本条目 ${file}`);
  return String(rows[0]!.id);
};

export const characterPath = `/character/${firstId('characters.json')}`;
export const rolePath = `/currency/role/${firstId('currency/role.json', 'roles')}`;

export const overflowPaths = [
  '/', '/character', '/lightcone', '/relic', '/monster',
  '/currency', '/currency/role', '/currency/item', '/currency/buff', '/currency/augment', '/currency/trait',
  characterPath, rolePath,
  `/lightcone/${firstId('light_cones.json')}`,
  `/relic/${firstId('relics.json')}`,
  `/currency/trait/${firstId('currency/traits.json', 'traits')}`,
];

export const smokePaths = [
  ...overflowPaths,
  `/monster/${firstId('monsters.json')}`,
  '/endgame',
  '/endgame/maze', '/endgame/maze/1036',
  '/endgame/story', '/endgame/story/2026',
  '/endgame/boss', '/endgame/boss/3020',
  '/endgame/peak', '/endgame/peak/9',
];
