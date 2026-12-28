
import { pathLabel } from '../../../lib/enum-labels';
import { escHtml, lightConeMaxFigureUrl, pathIconUrl } from '../../../lib/format';
import { imgHtml } from '../../../lib/image';
import { loadLocalLightCones } from '../../../services/api';
import type { CatalogItem, CatalogPageConfig } from '../types';
import { byReleaseDesc, currentRelease, loadVersionLabel, releaseMark, STAR_SVG } from './shared';

export const lightconePage: CatalogPageConfig = {
  id: 'lightcone',
  titleKey: 'catalog.lightcone.title',
  subtitle: 'LIGHT CONES',
  searchKey: 'catalog.lightcone.search',
  gridClass: 'nk-cat-grid nk-lc-grid',
  async fetchData() {
    const [list, label] = await Promise.all([loadLocalLightCones(), loadVersionLabel()]);
    const items: CatalogItem[] = [];
    for (const info of list) {
      if (!info.name) continue;
      const path = (info.path || '').toLowerCase();
      items.push({
        id: String(info.id),
        name: info.name,
        releaseVersion: info.release_version?.trim(),
        currentRelease: currentRelease(info.release_version, label),
        href: `/lightcone/${info.id}`,
        img: lightConeMaxFigureUrl(String(info.id)),
        pathImg: pathIconUrl(path),
        path,
        rarity: info.rarity,
        skillName: info.skill_name,
      });
    }
    items.sort((a, b) => {
      const order = byReleaseDesc(a, b);
      if (order) return order;
      const aId = Number(a.id);
      const bId = Number(b.id);
      const aHerta = aId >= 24000 ? 1 : 0;
      const bHerta = bId >= 24000 ? 1 : 0;
      if (aHerta !== bHerta) return aHerta - bHerta;
      return bId - aId;
    });
    return items;
  },
  buildFilters(data) {
    const pathIconMap: Record<string, string> = {};
    data.forEach((c) => {
      if (c.path && c.pathImg) pathIconMap[String(c.path)] = String(c.pathImg);
    });
    const paths = [...new Set(data.map((c) => String(c.path || '')).filter(Boolean))];
    return [
      {
        key: 'rarity', labelKey: 'catalog.filter.rarity',
        options: [
          { val: '', labelKey: 'catalog.all' },
          { val: '5', label: STAR_SVG + '5' },
          { val: '4', label: STAR_SVG + '4' },
          { val: '3', label: STAR_SVG + '3' },
        ],
      },
      {
        key: 'path', labelKey: 'catalog.filter.path',
        options: [
          { val: '', labelKey: 'catalog.all' },
          ...paths.map((p) => ({ val: p, label: pathLabel(p), icon: pathIconMap[p] })),
        ],
      },
    ];
  },
  renderCard(item, i) {
    const stars = '★'.repeat(Number(item.rarity) || 5);
    const path = String(item.path || '');
    const skillName = String(item.skillName || '');
    return `<a class="nk-lc-card" href="${escHtml(item.href)}" data-rarity="${escHtml(item.rarity)}" data-name="${escHtml(item.name)}" data-path="${escHtml(path)}" title="${escHtml(item.name)}" style="--i:${i}">
      <div class="nk-lc-card__img">
        ${releaseMark(item.currentRelease)}
        ${imgHtml(String(item.img || ''), { className: 'lc-avatar', alt: item.name as string, loading: 'lazy' })}
        <div class="nk-sk nk-sk--shimmer nk-lc-card__shimmer" aria-hidden="true"></div>
        ${item.pathImg ? `<div class="nk-lc-card__badge">${imgHtml(String(item.pathImg), { alt: pathLabel(path) })}</div>` : ''}
        <div class="nk-lc-card__info">
          <span class="nk-lc-card__name">${escHtml(item.name)}</span>
          <span class="nk-lc-card__stars-row" aria-hidden="true">${stars}</span>
          ${skillName ? `<span class="nk-lc-card__skill" title="${escHtml(skillName)}">${escHtml(skillName)}</span>` : ''}
        </div>
      </div>
    </a>`;
  },
};
