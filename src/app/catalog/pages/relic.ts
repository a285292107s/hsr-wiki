import { escHtml, itemIconUrl } from '../../../lib/format';
import { imgHtml } from '../../../lib/image';
import { loadLocalRelicSets } from '../../../services/api';
import type { CatalogItem, CatalogPageConfig } from '../types';
import { labelText as t } from '../../../lib/messages';
import { currentRelease, loadVersionLabel, releaseMark } from './shared';


export const relicPage: CatalogPageConfig = {
  id: 'relic',
  titleKey: 'catalog.relic.title',
  subtitle: 'RELICS',
  searchKey: 'catalog.relic.search',
  gridClass: 'nk-cat-grid nk-relic-grid',
  async fetchData() {
    const [list, label] = await Promise.all([loadLocalRelicSets(), loadVersionLabel()]);
    const items: CatalogItem[] = [];
    for (const info of list) {
      if (!info.name) continue;
      const reqNums = Array.isArray(info.require_num) ? info.require_num : [];
      const setType = reqNums.includes(4) ? '4' : '2';
      items.push({
        id: String(info.id),
        name: info.name,
        currentRelease: currentRelease(info.release_version, label),
        href: `/relic/${info.id}`,
        img: itemIconUrl(info.icon),
        set_type: setType,
        set_tag: t('relic.setPieces', { n: setType === '4' ? 4 : 2 }),
      });
    }
    items.sort((a, b) => Number(b.id) - Number(a.id));
    return items;
  },
  filters: [
    {
      key: 'set_type', labelKey: 'catalog.filter.setType',
      options: [
        { val: '', labelKey: 'catalog.all' },
        { val: '4', labelKey: 'catalog.option.set4Cavern' },
        { val: '2', labelKey: 'catalog.option.set2Planar' },
      ],
    },
  ],
  renderCard(item, i) {
    const tag = typeof item.set_tag === 'string' ? item.set_tag : '';
    return `<a class="nk-relic-card" href="${escHtml(item.href)}" data-name="${escHtml(item.name)}" data-set="${escHtml(String(item.set_type))}" title="${escHtml(item.name)}" style="--i:${i}">
      <div class="nk-relic-card__plate">
        ${releaseMark(item.currentRelease)}
        ${imgHtml(String(item.img || ''), { className: 'nk-relic-card__img', alt: item.name as string, loading: 'lazy' })}
        ${tag ? `<span class="nk-relic-card__tag">${escHtml(tag)}</span>` : ''}
      </div>
      <div class="nk-relic-card__info">
        <span class="nk-relic-card__name">${escHtml(item.name)}</span>
      </div>
    </a>`;
  },
};
