import { readJson } from './helpers';

const firstId = (file: string, listKey?: string): string => {
  type Rows = { id: number | string }[];
  const data = readJson<Rows | Record<string, Rows>>(`public/data/cn/${file}`);
  const rows = Array.isArray(data) ? data : data[listKey ?? ''];
  if (!rows?.length) throw new Error(`缺少样本条目 ${file}`);
  return String(rows[0]!.id);
};

export const characterPath = `/character/${firstId('characters.json')}`;
const currencyRoles = readJson<{ season: { id: number }; roles: { id: number; season_ids: number[]; equipment_id: number | null; name: string; avatar_id: number }[] }>('public/data/cn/currency/role.json');
const currencyTraits = readJson<{ season: { id: number }; traits: { id: number; season_id: number }[] }>('public/data/cn/currency/traits.json');
export const currentRoles = currencyRoles.roles.filter(row => row.season_ids.includes(currencyRoles.season.id));
export const rolePath = '/currency/role/' + currentRoles[0].id;
export const traitPath = '/currency/trait/' + currencyTraits.traits.find(row => row.season_id === currencyTraits.season.id)!.id;

export const overflowPaths = [
  '/', '/character', '/lightcone', '/relic', '/monster',
  '/currency/role', '/currency/item', '/currency/buff', '/currency/augment', '/currency/trait',
  characterPath, rolePath,
  `/lightcone/${firstId('light_cones.json')}`,
  `/relic/${firstId('relics.json')}`,
  traitPath,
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
