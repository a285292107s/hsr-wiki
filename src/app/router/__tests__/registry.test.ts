import { describe, it, expect, vi } from 'vitest';
import * as api from '../../../services/api';
import { createNkRouter } from '../index';
import { CATALOG_PAGES } from '../../catalog/pages';
import { NORMAL_NAV_ITEMS, CW_NAV_ITEMS } from '../../components/nav-items';
import type { NavItem } from '../../components/nav-items';
import indexableRoutes from '../../../../tools/indexable-routes.json';

const router = createNkRouter();

describe('site map consistency', () => {
  it('matches the static snapshot manifest to public Vue routes in both directions', () => {
    const publicPaths = router.getRoutes().flatMap(({ path, redirect, name }) => {
      if (redirect || ['settings', 'settings-cw', 'debug-console'].includes(String(name))) return [];
      const mode = path.match(/^(.+)\/:mode\(([^)]+)\)$/);
      if (mode) return mode[2].split('|').map((key) => `${mode[1]}/${key}`);
      return path.includes(':') ? [] : [path];
    });
    expect(publicPaths.sort()).toEqual([...indexableRoutes].sort());
    for (const path of indexableRoutes) {
      expect(router.resolve(path).name, path).not.toBe('not-found');
    }
  });

  it.each([
    ['/', '/character'],
    ['/currency', '/currency/role'],
    ['/currency/seasons', '/currency/role'],
  ])('redirects %s to the mode’s role catalog at %s', (from, to) => {
    expect(router.resolve(from).matched[0].redirect).toBe(to);
    expect(indexableRoutes).not.toContain(from);
    expect(indexableRoutes).toContain(to);
  });

  it('every nav item path resolves to a registered route', () => {
    const items: NavItem[] = [...NORMAL_NAV_ITEMS, ...CW_NAV_ITEMS];
    for (const item of items) {
      const r = router.resolve(item.path);
      expect(r.matched.length, `nav path "${item.path}" should match a route`).toBeGreaterThan(0);
      expect(r.name, `nav path "${item.path}" should not fall through to the not-found catch-all`).not.toBe('not-found');
      for (const ap of item.activePaths || []) {
        const ra = router.resolve(ap);
        expect(ra.matched.length, `nav activePath "${ap}" should match a route`).toBeGreaterThan(0);
        expect(ra.name, `nav activePath "${ap}" should not fall through to the not-found catch-all`).not.toBe('not-found');
      }
    }
  });

  it('仅放行货币战争当季详情，往季链接回对应图鉴', async () => {
    const season = { id: 2, sub_season_ids: [] };
    const roles = [1, 2].map(id => ({
      id, season_ids: [id], avatar_id: id, name: String(id), rarity: 1, front_back_type: null,
      heal_or_shield_display: null, charge_type: [], is_expert: false, max_sp_icon: '',
      trait_list: [], traits: [], equipment_id: null, special_avatar_id: null, female_avatar_id: null,
    }));
    const traits = [1, 2].map(id => ({
      id, season_id: id, name: String(id), desc: '', simple_desc: '', icon: '', mini_icon: '',
      activation_type: '', cat: 'combat' as const, base_params: [], sort_priority: id, layers: [], remarks: [],
    }));
    vi.spyOn(api, 'loadLocalCurrencyRoles').mockResolvedValue({ roles, season });
    vi.spyOn(api, 'loadLocalCurrencyTraits').mockResolvedValue({ traits, season });
    const destinations: string[] = [];
    const stop = router.beforeEach(to => {
      destinations.push(to.path);
      return false;
    });
    try {
      for (const path of ['/currency/role', '/currency/trait']) {
        await router.push(`${path}/1`);
        await router.push(`${path}/2`);
        expect(destinations.splice(0)).toEqual([path, `${path}/2`]);
      }
    } finally {
      stop();
      vi.restoreAllMocks();
    }
  });

  it('every catalog route maps to a registered catalog config and titles agree', () => {
    for (const route of router.getRoutes()) {
      const catalogId = route.meta.catalog as string | undefined;
      if (!catalogId) continue;
      const cfg = CATALOG_PAGES[catalogId];
      expect(cfg, `route ${route.path} catalog "${catalogId}" should exist in CATALOG_PAGES`).toBeDefined();
      expect(route.meta.titleKey, `route ${route.path} title should match catalog config`).toBe(cfg.titleKey);
    }
  });

  it('every catalog config has at least one route exposing it', () => {
    const routes = router.getRoutes();
    for (const key of Object.keys(CATALOG_PAGES)) {
      const hasRoute = routes.some((r) => r.meta.catalog === key);
      expect(hasRoute, `catalog "${key}" should be reachable via a route`).toBe(true);
    }
  });
});
