import type { MazeStageInvasion } from '../../services/types';
import { labelText as t } from '../../lib/messages';

export type PollutionHalf = 'stage1' | 'stage2' | 'level' | 'tierce';

export function pollutionLabel(inv: MazeStageInvasion | undefined | null): string {
  return inv ? t('vor.invasionLevel', { n: inv.level }) : '';
}

export interface PollutionPos {
  half: string;
  floor?: number;
  title?: string;
}

export function pollutionPosition(e: PollutionPos): string {
  if (e.half === 'tierce') return t('egd.pollution.tierceExtra');
  if (e.half === 'level') return e.title || t('egd.pollution.stage');
  const half = t(e.half === 'stage1' ? 'egd.pollution.half1' : 'egd.pollution.half2');
  return e.floor ? t('egd.pollution.floorHalf', { n: e.floor, half }) : half;
}

export function halfLabel(half: PollutionHalf): string {
  if (half === 'stage1') return t('egd.pollution.half1');
  if (half === 'stage2') return t('egd.pollution.half2');
  return '';
}
