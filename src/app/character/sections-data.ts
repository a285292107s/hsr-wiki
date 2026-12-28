import { fmtDesc } from '../../lib/format';
import type { CharacterData, Skill } from '../../services/types';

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

export function fmtBonus(type: string, sum: number): string {
  if (type === 'SpeedDelta') return `+${Math.round(sum)}`;
  return `+${Math.round(sum * 1000) / 10}%`;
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
