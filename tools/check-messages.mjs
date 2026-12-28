#!/usr/bin/env node

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SRC_DIR = join(ROOT, 'src');
const problems = [];
const base = JSON.parse(readFileSync(join(SRC_DIR, 'lib', 'messages.json'), 'utf8'));
const sourceKeys = Object.keys(base);
for (const key of sourceKeys) {
  if (!base[key]?.trim()) problems.push(`中文文案为空 ${key}`);
}
const DATA = join(ROOT, 'public', 'data', 'cn');
const readJsonSafe = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
{
  const itemsFile = join(DATA, 'items.json');
  if (existsSync(itemsFile)) {
    const raw = readJsonSafe(itemsFile);
    const rows = Array.isArray(raw) ? raw : (raw?.items ?? []);
    const subs = new Set(rows.map((r) => r?.sub_type).filter((v) => typeof v === 'string' && v));
    const missing = [...subs].filter((v) => base[`itemType.${v}`] === undefined).sort();
    if (missing.length) {
      problems.push(`items.json 的 sub_type 缺词典键 ${missing.length} 个（例：itemType.${missing[0]}）`);
    }
  }
  const charDir = join(DATA, 'characters');
  if (existsSync(charDir)) {
    const types = new Set();
    for (const f of readdirSync(charDir).filter((x) => x.endsWith('.json'))) {
      const d = readJsonSafe(join(charDir, f));
      if (!d) continue;
      for (const s of Object.values(d.skills ?? {})) if (s?.type) types.add(s.type);
      for (const s of Object.values(d.memosprite?.skills ?? {})) if (s?.type) types.add(s.type);
    }
    const missing = [...types].filter((v) => base[`skillType.${v}`] === undefined).sort();
    if (missing.length) problems.push(`角色技能类型缺词典键 ${missing.length} 个（例：skillType.${missing[0]}）`);
  }
  for (const k of ['endgame.status.live', 'endgame.status.ended', 'endgame.status.upcoming', 'endgame.status.unknown']) {
    if (base[k] === undefined) problems.push(`终局状态缺词典键（mazeStatusLabelKey 会产出它）：${k}`);
  }
  for (const k of ['propGroup.power', 'propGroup.damage', 'propGroup.speed', 'propGroup.survival', 'propGroup.mechanic', 'propGroup.other']) {
    if (base[k] === undefined) problems.push(`货币战争属性分组缺词典键（groupLabel 会产出它）：${k}`);
  }

  for (const k of ['monster.rank.boss', 'monster.rank.littleBoss', 'monster.rank.elite', 'monster.rank.minion']) {
    if (base[k] === undefined) problems.push(`怪物分类缺词典键（enum-labels 会产出它）：${k}`);
  }

  const curDir = join(DATA, 'currency');
  if (existsSync(curDir)) {
    const props = new Set();
    for (const f of readdirSync(curDir).filter((x) => x.endsWith('.json'))) {
      const text = readFileSync(join(curDir, f), 'utf8');
      for (const m of text.matchAll(/"property_type"\s*:\s*"([A-Za-z]+)"/g)) props.add(m[1]);
    }
    const missing = [...props].filter((v) => base[`prop.${v}`] === undefined).sort();
    if (missing.length) {
      problems.push(`货币战争数据出现未登记属性 ${missing.length} 个（例：prop.${missing[0]}）`);
    }
  }
}


function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === '__tests__' || name === 'node_modules') continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|vue)$/.test(name)) out.push(p);
  }
  return out;
}

const T_RE = /\b(?:t|labelText)\(\s*'([A-Za-z][\w.]*)'/g;
const used = new Map();
for (const file of walk(SRC_DIR)) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(T_RE)) {
    const key = m[1];
    if (!(key in base)) {
      used.set(key, used.get(key) ?? []);
      used.get(key).push(posix.normalize(file.slice(ROOT.length).split('\\').join('/')));
    }
  }
}
for (const [key, where] of used) {
  problems.push(`代码引用了不存在的词典键 ${key}（${[...new Set(where)].slice(0, 2).join(', ')}）`);
}

{
  const referenced = new Set();
  const KEY_RE = new RegExp(`(['"\`])((?:${sourceKeys.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')}))\\1`, 'g');
  const DYN_PREFIX_RE = /`([A-Za-z][\w.]*)\.\$\{/g;
  const dynPrefixes = new Set();
  for (const file of walk(SRC_DIR)) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(KEY_RE)) referenced.add(m[2]);
    for (const m of text.matchAll(DYN_PREFIX_RE)) dynPrefixes.add(m[1] + '.');
  }
  const DYN = ['itemType.', 'prop.', 'skillType.', 'monster.rank.', 'endgame.status.', 'propGroup.', 'stanceTag.'];
  for (const k of sourceKeys) {
    if (DYN.some((p) => k.startsWith(p)) || [...dynPrefixes].some((p) => k.startsWith(p))) referenced.add(k);
  }
  const unused = sourceKeys.filter((k) => !referenced.has(k)).sort();
  if (unused.length > 0) {
    console.log(`  [report] 未被引用的词典键 ${unused.length} 个：${unused.slice(0, 16).join(', ')}${unused.length > 16 ? ' …' : ''}`);
    console.log(`  [report]   动态前缀已识别 ${dynPrefixes.size} 个：${[...dynPrefixes].slice(0, 8).join(', ')}`);
  }
}

if (problems.length > 0) {
  console.error(`\n[FAIL] UI 词典校验失败，共 ${problems.length} 处：`);
  for (const p of problems.slice(0, 25)) console.error(`  - ${p}`);
  if (problems.length > 25) console.error(`  … 另有 ${problems.length - 25} 处`);
  process.exit(1);
}
console.log(
  `[PASS] UI 词典一致（${sourceKeys.length} 键；`
  + `${used.size === 0 ? '代码静态键全部存在' : ''}${used.size === 0 ? '' : '存在未登记键'}）`,
);
