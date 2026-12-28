import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { CATALOG_PAGES } from '../pages';
import { isCurrentSeason } from '../../../lib/cw-season';
import {
  loadLocalCurrencyAugments, loadLocalCurrencyEquipment, loadLocalCurrencyPortals,
  loadLocalCurrencyRoles, loadLocalCurrencyTraits,
} from '../../../services/api';
import { byReleaseDesc, currentRelease } from '../pages/shared';
import type { CatalogFilter } from '../types';
import { bySeasonDesc, mazeDateRange, mazeStatus, modeDefaultArtUrl, seasonBannerUrl, seasonDateParts, seasonHeroBgUrl, seasonPosterTabUrl, seasonTimeMs } from '../pages/endgame';
import cnMessages from '../../../lib/messages.json';
import { LOCAL_ICONS_BASE } from '../../../services/cdn';

const CN_KEYS = new Set(Object.keys(cnMessages));

it('上线版本按数字降序排列，未知版本置后', () => {
  const items = [{ name: 'A', releaseVersion: '4.9' }, { name: 'B' }, { name: 'C', releaseVersion: '4.10' }];
  expect(items.sort(byReleaseDesc).map(item => item.name)).toEqual(['C', 'A', 'B']);
});

declare const process: { cwd(): string };

const entries = Object.entries(CATALOG_PAGES);


async function readLocalText(filePath: string): Promise<string> {
  const fsp = (await import('node:fs/promises' as string)) as { readFile(p: string): Promise<Uint8Array> };
  const data = await fsp.readFile(filePath);
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(new Blob([data as unknown as BlobPart]));
  });
}

function urlToFsPath(url: string): string {
  let pathname = url;
  try {
    pathname = new URL(url).pathname;
  } catch {
  }
  const p = decodeURIComponent(pathname).replace(/^\/+/, '').replace(/\\/g, '/');
  const rel = p.startsWith('data/') ? `public/${p}` : p;
  return `${process.cwd()}/${rel}`;
}

function matchesFilter(item: Record<string, unknown>, key: string, val: string): boolean {
  const cur = item[key];
  if (cur == null) return false;
  if (Array.isArray(cur)) return cur.map(String).includes(val);
  return String(cur) === val;
}

describe('renderCard', () => {
  it('本版本标记忽略两端空格，拒绝前缀、子串与空版本', () => {
    expect(currentRelease(' 4.6 ', ' 4.6 ')).toBe('4.6');
    expect(currentRelease('4.6', '4')).toBeUndefined();
    expect(currentRelease('4', '4.6')).toBeUndefined();
    expect(currentRelease('', ' ')).toBeUndefined();
    expect(currentRelease(undefined, '4.6')).toBeUndefined();
  });

  it.each(['character', 'lightcone', 'relic'] as const)('%s 仅给当期条目展示版本号和上新说明', (key) => {
    const page = CATALOG_PAGES[key];
    const item = { name: '甲', href: `/${key}/1` };
    expect(page.renderCard(item, 0)).not.toContain('nk-cat-release');
    const latest = page.renderCard({ ...item, currentRelease: '4.6' }, 0);
    expect(latest).toContain('4.6 版本上新');
    expect(latest).toContain('v4.6');
  });

  it('endgame renderCard 输出紧凑赛季行（玩法图标+编号+名称+状态+日期），不含完整档案行徽章', () => {
    const egPage = CATALOG_PAGES.endgame;
    const item = { name: '琥珀恩赐', href: '/endgame/maze/101', mode: 'maze', id: 'ID 101', status: 'live', dateRange: '2023.01.01 – 01.15' };
    const html = egPage.renderCard(item, 0);
    expect(html).toContain('nk-eg-lrow');
    expect(html).toContain('nk-eg-lrow__icon');
    expect(html).toContain('ChallengeBossQuestTabImg1.png');
    expect(html).toContain('№ 101');
    expect(html).toContain('琥珀恩赐');
    expect(html).toContain('class="nk-eg-lrow__name" title="琥珀恩赐">琥珀恩赐</span>');
    expect(html).toContain('进行中');
    expect(html).toContain('2023.01.01 – 01.15');
    expect(html).not.toContain('nk-eg-card');
    expect(html).toContain('title="2023.01.01 – 01.15"');
  });

  it('endgame renderCard 把「贪饕污染」徽标挂在赛季名之后（不进状态/日期行）', () => {
    const egPage = CATALOG_PAGES.endgame;
    const base = { name: '琥珀恩赐', href: '/endgame/maze/101', mode: 'maze', id: 'ID 101', status: 'live', dateRange: '2023.01.01 – 01.15' };
    const html = egPage.renderCard({ ...base, pollution: { count: 2, levels: [1, 2] } }, 0);
    expect(html).toContain('贪饕污染');
    expect(html).not.toContain('含污染');
    expect(html).toContain('<span class="nk-eg-lrow__name" title="琥珀恩赐">琥珀恩赐</span><span class="nk-eg-lrow__poll"');
    expect(html.indexOf('nk-eg-lrow__poll')).toBeLessThan(html.indexOf('nk-eg-lrow__meta'));
    const plain = egPage.renderCard(base, 0);
    expect(plain).not.toContain('nk-eg-lrow__poll');
    expect(plain).toContain('2023.01.01 – 01.15');
  });

  it('endgame renderColumns 按玩法分列（每列一玩法，列头含徽记/名称/英文/数量，列内次序保持）', () => {
    const egPage = CATALOG_PAGES.endgame;
    const items = [
      { name: '永屹之城遗秘', href: '/endgame/maze/100', mode: 'maze', id: 'ID 100', status: 'live' },
      { name: '琥珀恩赐', href: '/endgame/maze/101', mode: 'maze', id: 'ID 101', status: 'weird' },
      { name: '游辞漫说', href: '/endgame/story/2001', mode: 'story', id: 'ID 2001' },
    ];
    const colHtml = egPage.renderColumns!(items, (it, i) => egPage.renderCard(it, i));
    expect(colHtml).toContain('nk-eg-col');
    expect(colHtml).toContain('忘却之庭');
    expect(colHtml).toContain('FORGOTTEN HALL');
    expect(colHtml).toContain('2');
    expect(colHtml).toContain('虚构叙事');
    expect(colHtml).toContain('PURE FICTION');
    expect(colHtml).toContain('1');
    expect(colHtml.indexOf('琥珀恩赐')).toBeGreaterThan(colHtml.indexOf('永屹之城遗秘'));
  });
});

describe('filters validity', () => {
  function assertFiltersValid(filters: CatalogFilter[], key: string) {
    expect(Array.isArray(filters), `${key}.filters should be array`).toBe(true);
    for (const f of filters) {
      expect(typeof f.key, `${key} filter.key`).toBe('string');
      expect(f.key.length).toBeGreaterThan(0);
      const hasLabel = typeof f.label === 'string' && f.label.length > 0;
      const hasKey = typeof f.labelKey === 'string' && f.labelKey.length > 0;
      expect(hasLabel || hasKey, `${key} filter 必须有 label 或 labelKey`).toBe(true);
      if (hasKey) expect(CN_KEYS.has(f.labelKey!), `${key} filter.labelKey ${f.labelKey} 应在 cn 词典里`).toBe(true);
      expect(Array.isArray(f.options), `${key} filter.options`).toBe(true);
      for (const opt of f.options) {
        expect(typeof opt.val, `${key} option.val`).toBe('string');
        const optLabel = typeof opt.label === 'string' && opt.label.length > 0;
        const optKey = typeof opt.labelKey === 'string' && opt.labelKey.length > 0;
        expect(optLabel || optKey, `${key} option ${opt.val} 必须有 label 或 labelKey`).toBe(true);
        if (optKey) {
          expect(CN_KEYS.has(opt.labelKey!), `${key} option.labelKey ${opt.labelKey} 应在 cn 词典里`).toBe(true);
        }
      }
    }
  }

  it('static filters (if present) have valid structure', () => {
    for (const [key, cfg] of entries) {
      if (cfg.filters !== undefined) {
        assertFiltersValid(cfg.filters, key);
      }
    }
  });

  it('buildFilters returns valid filters given stub data', () => {
    const stubData = [
      { name: 'A', element: 'fire', path: 'Destruction', rarity: 5, subType: 'Material', quality: 'gold', cat: 'offense' },
      { name: 'B', element: 'ice', path: 'Preservation', rarity: 4, subType: 'AvatarExp', quality: 'silver', cat: 'defense' },
    ];
    for (const [key, cfg] of entries) {
      if (cfg.buildFilters) {
        const result = cfg.buildFilters(stubData);
        assertFiltersValid(result, `${key}.buildFilters()`);
      }
    }
  });
});

describe('data-driven filter contract (real data)', () => {
  beforeAll(() => {
    vi.stubGlobal('fetch', async (input: unknown) => {
      const url = input instanceof URL ? input.href : String(input);
      const text = await readLocalText(urlToFsPath(url));
      return { ok: true, status: 200, text: async () => text };
    });
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it.each(['character', 'lightcone'] as const)('%s 默认按上线版本从新到旧排列', async (key) => {
    const items = await CATALOG_PAGES[key].fetchData!({ version: '' });
    expect(items.length).toBeGreaterThan(1);
    expect(items).toEqual([...items].sort(byReleaseDesc));
  });

  it('every filter.key resolves on real fetchData items', async () => {
    for (const [key, cfg] of entries) {
      if (!cfg.fetchData) continue;
      const items = await cfg.fetchData({ version: '' });
      expect(items.length, `${key} 应产出非空数据`).toBeGreaterThan(0);
      const filters = cfg.buildFilters ? cfg.buildFilters(items) : (cfg.filters || []);
      for (const f of filters) {
        const hits = items.filter((it) => it[f.key] !== undefined && it[f.key] !== null);
        expect(hits.length, `${key}.${f.key} 应在真实数据上命中字段`).toBeGreaterThan(0);
      }
    }
  }, 30000);

  it('every non-empty option.val matches at least one item', async () => {
    for (const [key, cfg] of entries) {
      if (!cfg.fetchData) continue;
      const items = await cfg.fetchData({ version: '' });
      const filters = cfg.buildFilters ? cfg.buildFilters(items) : (cfg.filters || []);
      for (const f of filters) {
        for (const opt of f.options) {
          if (!opt.val) continue;
          const hits = items.filter((it) => matchesFilter(it as unknown as Record<string, unknown>, f.key, opt.val));
          expect(hits.length, `${key}.${f.key} 选项 "${opt.label}"(${opt.val}) 应至少命中一条数据`)
            .toBeGreaterThan(0);
        }
      }
    }
  }, 30000);

  it('currency-trait split：详情面板按数据渲染分级与队员', async () => {
    const cfg = CATALOG_PAGES['currency-trait'];
    const items = await cfg.fetchData!({ version: '' });
    const combat = items.filter((item) => item.cat === 'combat');
    expect(combat.length).toBeGreaterThan(0);
    const item = combat[0]!;
    const layers = item.layers as unknown[];
    const members = item.members as unknown[];
    const html = cfg.split!.renderDetail(item);
    expect(html).toContain('nk-cwtp');
    expect(html).toContain(item.name as string);
    expect((html.match(/class="nk-cwtp__tier"/g) ?? []).length).toBe(layers.length);
    expect((html.match(/class="nk-cwtp__member"/g) ?? []).length).toBe(members.length);
    expect(html).toContain('nk-cwtp__effect');

    const huan = items.find((it) => it.id === '100302')!;
    const huanHtml = cfg.split!.renderDetail(huan);
    expect((huanHtml.match(/class="nk-cwtp__rule-panel"/g) ?? []).length).toBe(3);
    expect((huanHtml.match(/class="nk-cwtp__rule-tab"/g) ?? []).length).toBe(3);
    expect((huanHtml.match(/type="radio"/g) ?? []).length).toBe(3);
    expect(huanHtml).toContain('nk-cwtp__rule-panel');

    const qian = items.find((it) => it.id === '100602')!;
    const qianHtml = cfg.split!.renderDetail(qian);
    expect((qianHtml.match(/class="nk-cwtp__tier"/g) ?? []).length).toBe(6);
    expect(qianHtml).toContain('第 1 级');
    expect(qianHtml).not.toContain('人激活');
  }, 30000);

  it('货币战争五图鉴仅收当季条目，投资环境还须入册', async () => {
    const [roles, traits, equipment, portals, augments] = await Promise.all([
      loadLocalCurrencyRoles(), loadLocalCurrencyTraits(), loadLocalCurrencyEquipment(),
      loadLocalCurrencyPortals(), loadLocalCurrencyAugments(),
    ]);
    const expected = {
      role: roles.roles.filter(r => r.season_ids.includes(roles.season!.id!)),
      trait: traits.traits.filter(t => t.season_id === traits.season!.id),
      equipment: equipment.items.filter(e => e.season_ids?.includes(equipment.season!.id!)),
      portal: portals.portals.filter(p => p.in_book && p.season_id === portals.season!.id),
      augment: augments.augments.filter(a => a.season_id === augments.season!.id),
    };
    for (const [key, rows] of Object.entries(expected)) {
      const items = await CATALOG_PAGES[`currency-${key}`].fetchData!({ version: '' });
      expect(items.map(item => item.id).sort(), key).toEqual(rows.map(row => String(row.id)).sort());
    }
  }, 30000);

  it('endgame 赛季排序：单边排期参与排序，当期赛季不沉底（ADR 0038 回归）', async () => {
    const cfg = CATALOG_PAGES.endgame;
    if (!cfg.fetchData) return;
    const items = await cfg.fetchData({ version: '' });
    const maze = items.filter((it) => it.mode === 'maze');
    const pos = (id: string) => maze.findIndex((it) => it.id === id);
    expect(pos('ID 1036')).toBeLessThan(pos('ID 1035'));
    expect(pos('ID 1035')).toBeLessThan(pos('ID 1033'));
    expect(pos('ID 1034')).toBeLessThan(pos('ID 1033'));
    expect(pos('ID 1034')).toBeGreaterThan(pos('ID 1035'));
  });
});

describe('endgame 赛季排序与日期区间（ADR 0038）', () => {
  const item = (id: string, liveBegin?: string, liveEnd?: string) => ({ id, name: id, liveBegin, liveEnd });

  it('bySeasonDesc：排序键取首个已知端点，同日开始端在前，无日期按编号降序沉底', () => {
    const scrambled = [
      item('ID 900'),
      item('ID 1033', '2026-07-06 04:00:00', '2026-08-17 04:00:00'),
      item('ID 1035', undefined, '2026-11-02 04:00:00'),
      item('ID 100'),
      item('ID 1036', '2026-11-02 04:00:00'),
      item('ID 1034', '2026-08-17 04:00:00'),
    ];
    expect([...scrambled].sort(bySeasonDesc).map((it) => it.id))
      .toEqual(['ID 1036', 'ID 1035', 'ID 1034', 'ID 1033', 'ID 900', 'ID 100']);
  });

  it('mazeDateRange：单边日期各取已知端（仅结束端渲染 – 截止日）', () => {
    expect(mazeDateRange({ live_begin: '2026-08-17 04:00:00', live_end: '' })).toBe('2026.08.17 –');
    expect(mazeDateRange({ live_begin: '', live_end: '2026-11-02 04:00:00' })).toBe('– 2026.11.02');
    expect(mazeDateRange({ live_begin: '', live_end: '' })).toBe('');
  });

  it('seasonTimeMs / seasonDateParts：裸串按 +08:00 解释，带时区串按原语义（ADR 0060）', () => {
    expect(seasonTimeMs('2026-11-02 04:00:00')).toBe(Date.parse('2026-11-02T04:00:00+08:00'));
    expect(seasonTimeMs('2026-11-02')).toBe(Date.parse('2026-11-02T00:00:00+08:00'));
    expect(seasonTimeMs('2026-11-02T04:00:00Z')).toBe(Date.parse('2026-11-02T04:00:00Z'));
    expect(seasonTimeMs('')).toBeNull();
    expect(seasonTimeMs('not-a-date')).toBeNull();
    expect(seasonDateParts('2026-11-02 04:00:00')).toBe('2026.11.02');
    expect(seasonDateParts('2026-11-02T21:30:00Z')).toBe('2026.11.03');
    expect(seasonDateParts('')).toBeNull();
  });

  it('mazeStatus 的当期判据锚在排期时区边界（不是运行环境边界）', () => {
    vi.useFakeTimers();
    try {
      const ending = { live_begin: '', live_end: '2026-12-14 04:00:00' };
      vi.setSystemTime(Date.parse('2026-12-14T03:00:00+08:00'));
      expect(mazeStatus(ending)).toBe('live');
      vi.setSystemTime(Date.parse('2026-12-14T05:00:00+08:00'));
      expect(mazeStatus(ending)).toBe('ended');
      const starting = { live_begin: '2026-11-02 04:00:00', live_end: '' };
      vi.setSystemTime(Date.parse('2026-11-02T03:00:00+08:00'));
      expect(mazeStatus(starting)).toBe('upcoming');
      vi.setSystemTime(Date.parse('2026-11-02T05:00:00+08:00'));
      expect(mazeStatus(starting)).toBe('live');
      expect(mazeStatus({ live_begin: '', live_end: '' })).toBe('unknown');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('endgame 图标 URL（白名单 + 玩法级默认兜底）', () => {
  const BASE = 'https://cdn.jsdelivr.net/gh/a285292107s/StarRailTextures@main/assets/asbres/spriteoutput';

  it('modeDefaultArtUrl 四模式统一用玩法级默认图标（Img1-4，抛弃每季页签图）', () => {
    expect(modeDefaultArtUrl('maze')).toBe(`${LOCAL_ICONS_BASE}/uiart/ui/challengeboss/ChallengeBossQuestTabImg1.png`);
    expect(modeDefaultArtUrl('story')).toBe(`${LOCAL_ICONS_BASE}/uiart/ui/challengeboss/ChallengeBossQuestTabImg2.png`);
    expect(modeDefaultArtUrl('boss')).toBe(`${LOCAL_ICONS_BASE}/uiart/ui/challengeboss/ChallengeBossQuestTabImg3.png`);
    expect(modeDefaultArtUrl('peak')).toBe(`${LOCAL_ICONS_BASE}/uiart/ui/challengeboss/ChallengeBossQuestTabImg4.png`);
  });

  it('modeDefaultArtUrl 未知/空模式回退空串', () => {
    expect(modeDefaultArtUrl('unknown')).toBe('');
    expect(modeDefaultArtUrl('')).toBe('');
  });

  it('seasonBannerUrl 解析横幅（DailyMission/Banner），白名单外返回空串', () => {
    expect(seasonBannerUrl({ theme_banner: 'SpriteOutput/DailyMission/Banner/ChallengeThemeBanner_2001.png' }))
      .toBe(`${BASE}/dailymission/banner/ChallengeThemeBanner_2001.png`);
    expect(seasonBannerUrl({ theme_banner: 'SpriteOutput/UI/Abyss/Process/TypeIcon/AbyssSwitchW01_Off.png' })).toBe('');
    expect(seasonBannerUrl(null)).toBe('');
  });

  it('seasonPosterTabUrl 解析海报页签（Quest/TabIcon）', () => {
    expect(seasonPosterTabUrl({ poster_tab: 'SpriteOutput/Quest/TabIcon/BtnChallengePeak_4001.png' }))
      .toBe(`${BASE}/quest/tabicon/BtnChallengePeak_4001.png`);
    expect(seasonPosterTabUrl({ poster_tab: 'SpriteOutput/UI/Abyss/Process/TypeIcon/AbyssSwitchW01_Off.png' })).toBe('');
    expect(seasonPosterTabUrl(null)).toBe('');
  });

  it('seasonHeroBgUrl 按模式取唯一大图（background/theme_bg/handbook_banner），白名单外返回空串', () => {
    expect(seasonHeroBgUrl({ background: 'SpriteOutput/Abyss/UI3D_SceneBg/AbyssSenceBg_01.png' }))
      .toBe(`${BASE}/abyss/ui3d_scenebg/AbyssSenceBg_01.png`);
    expect(seasonHeroBgUrl({ theme_bg: 'SpriteOutput/ChallengeTheme/ThemeBg/ChallengeThemeBg_2001.png' }))
      .toBe(`${BASE}/challengetheme/themebg/ChallengeThemeBg_2001.png`);
    expect(seasonHeroBgUrl({ handbook_banner: 'SpriteOutput/DailyMission/Banner/ChallengePeakPanelBanner_4002.png' }))
      .toBe(`${BASE}/dailymission/banner/ChallengePeakPanelBanner_4002.png`);
    expect(seasonHeroBgUrl({ theme_bg: 'SpriteOutput/ChallengeTheme/ThemeBg/A.png', handbook_banner: 'SpriteOutput/DailyMission/Banner/B.png' }))
      .toBe(`${BASE}/challengetheme/themebg/A.png`);
    expect(seasonHeroBgUrl({})).toBe('');
    expect(seasonHeroBgUrl({ background: 'SpriteOutput/UI/Abyss/Process/TypeIcon/AbyssSwitchW01_On.png' })).toBe('');
    expect(seasonHeroBgUrl(null)).toBe('');
  });
});

describe('货币战争当季归属', () => {
  it('赛季缺失或为空时，单季与多季条目都不显示', () => {
    for (const item of [{ season_id: null }, { season_id: 1 }, { season_ids: [1, 2] }]) {
      expect(isCurrentSeason(item)).toBe(false);
      expect(isCurrentSeason(item, { id: null })).toBe(false);
    }
  });

  it('收录多季共有条目，排除往季与未标注归属的条目', () => {
    expect(isCurrentSeason({ season_ids: [1, 2] }, { id: 2 })).toBe(true);
    expect(isCurrentSeason({ season_id: 2 }, { id: 2 })).toBe(true);
    expect(isCurrentSeason({ season_id: 1 }, { id: 2 })).toBe(false);
    expect(isCurrentSeason({ season_ids: null }, { id: 2 })).toBe(false);
  });
});
