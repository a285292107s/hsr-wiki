import { imgHtml } from '../../../lib/image';
import { escHtml, gridFightIconUrl, fmtDesc } from '../../../lib/format';
import { loadLocalCurrencyAugments } from '../../../services/api';
import type { CatalogItem, CatalogPageConfig, CatalogFilter } from '../types';
import { loadCwCatalogCss } from './shared';
import { labelText as t } from '../../../lib/messages';

const QUALITY_KEY: Record<string, string> = {
  Silver: 'catalog.quality.silver', Gold: 'catalog.quality.gold', Prismatic: 'catalog.quality.prismatic',
};
const QUALITY_ORDER = ['Silver', 'Gold', 'Prismatic'];

function renderAugmentCard(item: CatalogItem, index = 0): string {
  const icon = gridFightIconUrl(item.icon as string) || gridFightIconUrl(item.mini_icon as string);
  const quality = (item.quality as string) || '';
  const qLabel = QUALITY_KEY[quality] ? t(QUALITY_KEY[quality]) : quality;
  const desc = fmtDesc(item.desc as string, item.params as number[]);
  return `<div class="nk-cw-card nk-cw-augment-card" data-quality="${escHtml(quality)}" style="--i:${index}" title="${escHtml(item.name)}">
      <div class="nk-cw-card__icon">${imgHtml(icon, { alt: item.name as string, loading: 'lazy' })}</div>
      <div class="nk-cw-card__body">
        <div class="nk-cw-card__name">${escHtml(item.name)}</div>
        ${qLabel ? `<span class="nk-cw-tag nk-cw-tag--${quality.toLowerCase()}">${escHtml(qLabel)}</span>` : ''}
        <div class="nk-cw-card__desc">${desc}</div>
      </div>
    </div>`;
}

export const currencyAugmentPage: CatalogPageConfig = {
  id: 'currency-augment',
  titleKey: 'catalog.titleWithMode',
  titleArgs: { mode: 'catalog.currencyWar', name: 'nav.cwAugment' },
  subtitle: 'AUGMENTS',
  searchKey: 'catalog.cwAugment.search',
  gridClass: 'nk-cat-grid nk-cw-grid nk-cw-grid--wide',
  skeleton: { variant: 'row' },
  styles: [loadCwCatalogCss],
  async fetchData(ctx) {
    const { augments, season } = await loadLocalCurrencyAugments();
    const currentSeason = ctx?.cwSeason ?? season?.id ?? null;
    const scoped = currentSeason == null ? augments : augments.filter((a) => a.season_id === currentSeason);
    return scoped.map((a) => ({
      id: String(a.id),
      name: a.name,
      icon: a.icon,
      mini_icon: a.mini_icon,
      quality: a.quality,
      category_id: a.category_id,
      desc: a.desc,
      params: a.params,
      chapter_limit: a.chapter_limit,
    }));
  },
  buildFilters(items: CatalogItem[]) {
    const filters: CatalogFilter[] = [];
    const qualities = [...new Set(items.map((it) => it.quality as string).filter(Boolean))]
      .sort((a, b) => QUALITY_ORDER.indexOf(a) - QUALITY_ORDER.indexOf(b));
    if (qualities.length) {
      filters.push({
        key: 'quality',
        labelKey: 'catalog.filter.quality',
        options: [
          { val: '', labelKey: 'catalog.all' },
          ...qualities.map((q) => (QUALITY_KEY[q] ? { val: q, labelKey: QUALITY_KEY[q] } : { val: q, label: q })),
        ],
      });
    }
    return filters;
  },
  renderCard: (item, i) => renderAugmentCard(item, i),
};
