import { PROP_ICON } from '../../lib/constants';
import { propLabel } from '../../lib/enum-labels';
import { cdnSrc } from '../../lib/image';
import { escHtml, fmtDesc, iconUrl } from '../../lib/format';
import { extraTerms } from './utils';
import type { CharacterData, Skill, SkillExtra, SkillTree } from '../../services/types';

export interface CharAbility {
  pointId: number | null;
  name: string;
  icon: string;
  descHtml: string;
  idx: number;
  terms: SkillExtra[];
}

export interface CharBonus {
  type: string;
  name: string;
  value: string;
  icon: string;
}

export interface CharStory {
  key: string;
  idx: number;
  html: string;
}

export type CharVoiceLang = 'zh' | 'ja' | 'ko' | 'en';

export interface CharVoice {
  lang: CharVoiceLang;
  name: string;
}

export function charAbilities(d: CharacterData | null): CharAbility[] {
  if (!d || !d.skill_trees) return [];
  const list: SkillTree[] = [];
  Object.values(d.skill_trees).forEach((tree) => {
    const n = tree['1'] || tree[Object.keys(tree)[0]];
    if (n && n.point_name && n.point_desc) list.push(n);
  });
  return list.map((ab, idx) => ({
    pointId: ab.point_id ?? null,
    name: ab.point_name as string,
    icon: ab.icon ? iconUrl(ab.icon) : '',
    descHtml: fmtDesc(ab.point_desc, ab.param_list || []),
    idx,
    terms: extraTerms(ab),
  }));
}

function aggregate(trees: Record<string, Record<string, SkillTree>> | undefined): Map<string, { name: string; sum: number }> {
  const agg = new Map<string, { name: string; sum: number }>();
  if (!trees) return agg;
  for (const tree of Object.values(trees)) {
    for (const node of Object.values(tree)) {
      if (!node.status_add_list) continue;
      for (const s of node.status_add_list) {
        const cur = agg.get(s.property_type);
        if (cur) cur.sum += s.value;
        else agg.set(s.property_type, { name: s.name, sum: s.value });
      }
    }
  }
  return agg;
}

function bonusValue(type: string, sum: number): string {
  if (type === 'SpeedDelta') return `+${Math.round(sum)}`;
  return `+${Math.round(sum * 1000) / 10}%`;
}

export function charAttrBonuses(d: CharacterData | null): CharBonus[] {
  if (!d) return [];
  return [...aggregate(d.skill_trees).entries()].map(([type, b]) => {
    const key = PROP_ICON[type];
    return {
      type,
      name: propLabel(type, b.name && b.name !== '{}' ? b.name : type),
      value: bonusValue(type, b.sum),
      icon: key ? cdnSrc('trace', `Icon${key}.webp`) : '',
    };
  });
}

export function charStories(d: CharacterData | null): CharStory[] {
  const stories = d && d.chara_info && d.chara_info.stories;
  if (!stories) return [];
  return Object.entries(stories)
    .filter(([, v]) => !!v)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([key, v]) => ({
      key,
      idx: Number(key) + 1,
      html: escHtml(v as string).replace(/\\n/g, '<br>'),
    }));
}

export function charVoices(d: CharacterData | null): CharVoice[] {
  const va = d && d.chara_info && d.chara_info.va;
  if (!va) return [];
  const order: Array<[CharVoiceLang, 'chinese' | 'japanese' | 'korean' | 'english']> = [
    ['zh', 'chinese'],
    ['ja', 'japanese'],
    ['ko', 'korean'],
    ['en', 'english'],
  ];
  const out: CharVoice[] = [];
  for (const [lang, field] of order) {
    const name = va[field];
    if (name) out.push({ lang, name });
  }
  return out;
}

export interface SkillLevelTable {
  cols: string[];
  rows: Array<{ lv: number; cells: Array<number | string> }>;
}

export interface SkillSourceLink {
  kind: 'rank' | 'tree';
  num: string;
  name: string;
  icon: string;
  descHtml: string;
}

export function skillMaxLevel(sk: Skill | null): number {
  return sk && sk.level ? Object.keys(sk.level).length : 1;
}

export function skillDefaultLevel(sk: Skill | null): number {
  const max = skillMaxLevel(sk);
  if (!sk) return 1;
  return Math.min(sk.type === 'Normal' ? 6 : 10, max);
}

export function skillLevelTable(sk: Skill | null): SkillLevelTable | null {
  const level = sk && sk.level;
  if (!level) return null;
  const levels = Object.keys(level).map(Number).sort((a, b) => a - b);
  if (levels.length <= 1) return null;
  const maxParams = Math.max(...levels.map((l) => (level[l].param_list || []).length));
  if (maxParams === 0) return null;
  const cols = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.slice(0, maxParams).split('');
  const rows = levels.map((lv) => {
    const params = level[lv].param_list || [];
    const cells = cols.map((_, i) => (params[i] != null ? params[i] : ''));
    return { lv, cells };
  });
  return { cols, rows };
}

export function skillSourceLinks(sk: Skill | null, d: CharacterData | null): SkillSourceLink[] {
  const links: SkillSourceLink[] = [];
  if (!sk || !d) return links;

  const rankIds = sk.rated_rank_id || [];
  if (rankIds.length && d.ranks) {
    for (const [num, rank] of Object.entries(d.ranks)) {
      if (rankIds.includes(rank.id)) {
        links.push({
          kind: 'rank',
          num: `E${num}`,
          name: rank.name,
          icon: rank.icon,
          descHtml: fmtDesc(rank.desc, rank.param_list),
        });
      }
    }
  }

  const treeIds = sk.rated_skill_tree_id || [];
  if (treeIds.length && d.skill_trees) {
    const byId = new Map<number, { name: string; desc: string; params: number[]; icon: string }>();
    for (const tree of Object.values(d.skill_trees)) {
      for (const node of Object.values(tree)) {
        if (node.point_id && node.point_name) {
          byId.set(node.point_id, {
            name: node.point_name,
            desc: node.point_desc || '',
            params: node.param_list || [],
            icon: node.icon || '',
          });
        }
      }
    }
    for (const pid of treeIds) {
      const hit = byId.get(pid) ?? byId.get(Number('1' + String(pid)));
      if (!hit) continue;
      links.push({
        kind: 'tree',
        num: String(pid),
        name: hit.name,
        icon: hit.icon,
        descHtml: fmtDesc(hit.desc, hit.params),
      });
    }
  }

  return links;
}
