import { activeLocale } from './i18n/active';
import { labelTextOr } from './label-translator';

const labels: typeof __ENUM_LABELS__ = typeof __ENUM_LABELS__ === 'undefined' ? {} : __ENUM_LABELS__;

export function propLabel(id: string, fallback?: string): string {
  return labels[activeLocale()]?.properties[id] ?? fallback ?? id;
}

export function elemLabel(id: string): string {
  return labels[activeLocale()]?.elements[id.toLowerCase()] ?? id;
}

export function pathLabel(id: string): string {
  return labels[activeLocale()]?.paths[id.toLowerCase()] ?? id;
}

export function skillTypeLabel(type: string | null | undefined, fallback?: string): string {
  return type ? labelTextOr(`skillType.${type}`, fallback || type) : (fallback ?? '');
}

export function stanceTagLabel(stance: string): string {
  return labelTextOr(`stanceTag.${stance}`, stance);
}

export function relicSlotLabel(piece: { type: string; type_name?: string }): string {
  return piece.type_name || piece.type;
}

const MONSTER_RANK_SUFFIX: Record<string, string> = {
  Minion: 'minion',
  MinionLv2: 'minion',
  Elite: 'elite',
  LittleBoss: 'littleBoss',
  BigBoss: 'boss',
};

export function monsterRankKey(rank: string | null | undefined): string {
  return `monster.rank.${MONSTER_RANK_SUFFIX[rank ?? ''] ?? 'minion'}`;
}

const CW_POSITION_KEY: Record<string, string> = {
  Front: 'catalog.position.front', Back: 'catalog.position.back', Both: 'catalog.position.both',
};

const CW_CHARGE_KEY: Record<string, string> = {
  Speed: 'catalog.charge.speed', EnergyBar: 'catalog.charge.specialEnergy',
  MaxSP: 'catalog.charge.ultEnergy', MaxHP: 'catalog.charge.maxHp', SP: 'catalog.charge.sp',
};

const CW_TRAIT_CAT_KEY: Record<string, string> = {
  faction: 'catalog.traitCat.faction', combat: 'catalog.traitCat.combat', special: 'catalog.traitCat.special',
};

const CW_COST_KEY: Record<string, string> = {
  '1': 'catalog.cost.1', '2': 'catalog.cost.2', '3': 'catalog.cost.3',
  '4': 'catalog.cost.4', '5': 'catalog.cost.5', '6+': 'catalog.cost.special',
};

export function cwPositionKey(v: string | null | undefined): string | undefined {
  return CW_POSITION_KEY[v ?? ''];
}

export function cwChargeKey(v: string | null | undefined): string | undefined {
  return CW_CHARGE_KEY[v ?? ''];
}

export function cwTraitCatKey(v: string | null | undefined): string | undefined {
  return CW_TRAIT_CAT_KEY[v ?? ''];
}

export function cwCostKey(v: string | null | undefined): string | undefined {
  return CW_COST_KEY[v ?? ''];
}

const CW_TRAIT_QUALITY_KEY: Record<string, string> = {
  Silver: 'catalog.quality.silver',
  Gold: 'catalog.quality.gold',
  Multicolor: 'catalog.quality.multicolor',
  Unique: 'catalog.quality.unique',
};

export function cwTraitQualityKey(v: string | null | undefined): string | undefined {
  return CW_TRAIT_QUALITY_KEY[v ?? ''];
}
