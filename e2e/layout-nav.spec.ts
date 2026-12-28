import { test, expect, type Page } from '@playwright/test';
import { collectConsoleIssues, settleAnimations, waitForCatalogCards } from './helpers';
import { noUnknownOverflow } from './layout.shared';

test.describe('布局验收：全站顶部导航', () => {
  for (const width of [390, 800, 1600]) {
    test(`${width}px：顶部导航随页面滚动保持可见`, { tag: '@viewport-pinned' }, async ({ page }) => {
      await page.setViewportSize({ width, height: 780 });
      await page.goto('/character');
      const nav = page.locator('nav.ui-top-nav');
      await expect(nav).toBeVisible();
      await expect(page.locator('.ui-site-header')).toHaveCSS('position', 'sticky');
      await waitForCatalogCards(page);
      const top = await nav.evaluate((el) => el.getBoundingClientRect().top);
      const scroller = page.locator('#nk-catalog-app');
      await expect.poll(() => scroller.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
      await scroller.evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }));
      await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await expect.poll(() => nav.evaluate((el) => el.getBoundingClientRect().top)).toBe(top);
      await noUnknownOverflow(page);
    });
  }
  const normalSections = ['/character', '/lightcone', '/relic', '/endgame'];
  const cwSections = ['/currency/role', '/currency/item', '/currency/buff', '/currency/augment', '/currency/trait'];
  for (const { width, route, activeHref, sections } of [
    { width: 320, route: '/relic', activeHref: '/relic', sections: normalSections },
    { width: 320, route: '/currency/trait', activeHref: '/currency/trait', sections: cwSections },
  ]) {
    test(`${width}px：${route} 当前项常显，折叠项可访问`, { tag: '@viewport-pinned' }, async ({ page }) => {
      await page.setViewportSize({ width, height: 780 });
      await page.goto(route);
      const nav = page.locator('nav.ui-top-nav');
      const active = nav.locator(`a[href="${activeHref}"][aria-current="page"]`);
      await expect(active).toBeVisible();
      const more = nav.locator('.ui-sidebar-more');
      await expect(more).toHaveAttribute('aria-expanded', 'false');
      await more.click();
      await expect(more).toHaveAttribute('aria-expanded', 'true');
      if (route === '/currency/trait') {
        await expect.poll(() => new URL(page.url()).searchParams.has('cat')).toBe(true);
        await expect(more).toHaveAttribute('aria-expanded', 'true');
      }
      const dropdown = page.locator('.ui-more');
      await expect(dropdown).toBeVisible();
      await expect(dropdown.locator(`a[href="${activeHref}"]`)).toHaveCount(0);
      const headerHrefs = await nav.locator('.ui-top-nav__links a').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
      const drawerHrefs = await dropdown.locator('a.ui-more__item').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
      const union = [...headerHrefs, ...drawerHrefs];
      expect(headerHrefs.length).toBeGreaterThanOrEqual(1);
      expect(headerHrefs).toEqual(sections.filter(path => headerHrefs.includes(path)));
      await expect(dropdown).toBeInViewport({ ratio: 1 });
      if (drawerHrefs.length > 1) {
        const first = await dropdown.locator('a').first().boundingBox();
        const second = await dropdown.locator('a').nth(1).boundingBox();
        expect(first?.y).toBe(second?.y);
        expect(first?.x).toBeLessThan(second!.x);
      }
      expect(new Set(union).size, '顶栏与「更多」不得重复同一路由').toBe(union.length);
      expect([...new Set(union)].sort(), '当前模式的每个章节都必须可达').toEqual([...sections].sort());
      const firstItem = dropdown.locator('.ui-more__item').first();
      await expect(firstItem).toBeVisible();
      await noUnknownOverflow(page);
      await page.keyboard.press('Escape');
      await expect(dropdown).toBeHidden();
      await expect(more).toBeFocused();
      await expect(more).toHaveAttribute('aria-expanded', 'false');
    });
  }

  test('窄屏标签完整显示，章节和工具均在顶栏内', { tag: '@viewport-pinned' }, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/lightcone');
    const nav = page.locator('nav.ui-top-nav');
    const label = nav.locator('.ui-top-nav__links [aria-current="page"] .ui-sidebar-link__label');
    await expect(label).toBeVisible();
    await expect.poll(() => label.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    await expect.poll(() => nav.evaluate(el => {
      const bar = el.getBoundingClientRect();
      return [...el.querySelectorAll<HTMLElement>('.ui-top-nav__links a, .ui-sidebar-more, .ui-sidebar-swap, .ui-sidebar-search, .ui-sidebar-settings')].every(item => {
        const box = item.getBoundingClientRect();
        return box.width >= 44 && box.height >= 44 && box.left >= bar.left && box.right <= bar.right &&
          box.top >= bar.top && box.bottom <= bar.bottom && item.scrollWidth <= item.clientWidth;
      });
    })).toBe(true);
    await expect(nav.locator('.ui-sidebar-more')).toBeVisible();
    await nav.locator('.ui-sidebar-more').press('Enter');
    await expect(page.locator('.ui-more')).toBeInViewport({ ratio: 1 });
  });

  test('鼠标直达或触摸菜单切换章节后，顶栏显示新章节', async ({ page, isMobile }) => {
    // e2e-viewport-ok: 触摸菜单需要手机仿真和折叠宽度
    if (isMobile) await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/relic');
    const more = page.locator('.ui-sidebar-more');
    if (!isMobile) {
      await page.locator('.ui-top-nav__links a[href="/endgame"]').click();
    } else {
      await more.tap();
      await page.locator('.ui-more a[href="/endgame"]').tap();
      await expect(more).toHaveAttribute('aria-expanded', 'false');
    }
    await expect(page.locator('.ui-top-nav__links a[href="/endgame"][aria-current="page"]')).toBeVisible();
  });

  test('缩放时逐步展开，全部放下时关闭菜单，缩回仍保留当前章节', { tag: '@viewport-pinned' }, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/endgame');
    const links = page.locator('.ui-top-nav__links a');
    const current = page.locator('.ui-top-nav__links [aria-current="page"]');
    await expect(current).toHaveAttribute('href', '/endgame');
    await expect.poll(() => links.count()).toBeGreaterThanOrEqual(1);
    const narrowCount = await links.count();
    await page.locator('.ui-sidebar-more').click();
    await expect(page.locator('.ui-more')).toBeVisible();
    await page.setViewportSize({ width: 520, height: 780 });
    await expect(links).toHaveCount(normalSections.length);
    await expect(page.locator('.ui-more')).toBeHidden();
    await page.setViewportSize({ width: 320, height: 780 });
    await expect(links).toHaveCount(narrowCount);
    await expect(current).toHaveAttribute('href', '/endgame');
  });

  test('手机品牌直达角色图鉴，搜索始终可见', { tag: '@viewport-pinned' }, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 780 });
    await page.goto('/endgame');
    const nav = page.locator('.ui-top-nav');
    const home = nav.locator('.ui-sidebar-brand');
    await expect(home).toHaveCount(1);
    await expect(home.locator('.ui-sidebar-brand__mark')).toBeVisible();
    await expect(home.locator('.ui-sidebar-brand__text')).toBeHidden();
    await expect(home).not.toHaveAttribute('aria-current', 'page');
    await home.click();
    await expect(home).toHaveAttribute('aria-current', 'page');
    for (const width of [375, 378, 390]) {
      await page.setViewportSize({ width, height: 780 });
      await expect(nav.locator('.ui-sidebar-swap .ui-sidebar-link__label')).toBeVisible();
      await expect(nav.locator('.ui-sidebar-search')).toBeInViewport({ ratio: 1 });
      await expect(nav.locator('.ui-top-nav__links [aria-current]')).toBeInViewport({ ratio: 1 });
    }
  });

  test('货币战争手机顶栏直达角色图鉴与搜索', { tag: '@viewport-pinned' }, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 780 });
    await page.goto('/currency/role');
    const nav = page.locator('.ui-top-nav');
    const home = nav.locator('.ui-sidebar-brand');
    await expect(home.locator('.ui-sidebar-brand__mark')).toBeVisible();
    await expect(home).toHaveAttribute('href', '/currency/role');
    await home.click();
    await expect(page).toHaveURL(/\/currency\/role(?:\?.*)?$/);
    await expect(home).toHaveAttribute('aria-current', 'page');
    for (const width of [375, 378, 390, 400]) {
      await page.setViewportSize({ width, height: 780 });
      await expect(nav.locator('.ui-sidebar-swap__short')).toBeVisible();
      await expect(nav.locator('.ui-sidebar-search')).toBeInViewport({ ratio: 1 });
      await expect(nav.locator('.ui-top-nav__links [aria-current]')).toBeInViewport({ ratio: 1 });
      await expect.poll(() => nav.evaluate(el => {
        const controls = el.querySelectorAll('.ui-sidebar-brand, .ui-top-nav__links a, .ui-sidebar-swap, .ui-sidebar-search, .ui-sidebar-settings');
        let right = 0;
        return [...controls].every(control => {
          const box = control.getBoundingClientRect();
          const fits = box.left >= right && box.right <= el.clientWidth && box.width >= 44 && box.height >= 44;
          right = box.right;
          return fits;
        });
      })).toBe(true);
    }
  });

  test('桌面品牌返回当前模式的角色图鉴', { tag: '@viewport-pinned' }, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 780 });
    await page.goto('/currency/role');
    const nav = page.locator('.ui-top-nav');
    const home = nav.locator('.ui-sidebar-brand');
    await expect(home.locator('.ui-sidebar-brand__text')).toBeVisible();
    await expect(home.locator('.ui-sidebar-brand__mark')).toBeVisible();
    await expect(home).toHaveAttribute('href', '/currency/role');
    await home.click();
    await expect(page).toHaveURL(/\/currency\/role(?:\?.*)?$/);
    await expect(home).toHaveAttribute('aria-current', 'page');
    await expect(nav.locator('.ui-top-nav__links a')).toHaveCount(cwSections.length);
    await nav.locator('.ui-sidebar-swap').click();
    await expect(page).toHaveURL(/\/character$/);
    await home.click();
    await expect(page).toHaveURL(/\/character$/);
    await expect(home).toHaveAttribute('aria-current', 'page');
    await expect(nav.locator('.ui-top-nav__links a')).toHaveCount(normalSections.length);
  });

  test('宽桌面：章节项全量平铺，不出现折叠入口', { tag: '@viewport-pinned' }, async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 900 });
    await page.goto('/relic');
    const nav = page.locator('nav.ui-top-nav');
    await expect(nav.locator('a[href="/relic"][aria-current="page"]')).toBeVisible();
    await expect(nav.locator('.ui-top-nav__links a[href="/character"]')).toBeVisible();
    await expect(nav.locator('.ui-sidebar-more')).toBeHidden();
    await noUnknownOverflow(page);
  });
});
test.describe('布局验收：跨模式入口文案', () => {

  test('可见标签 = 目的地模式名（常规↔货币战争双向），点击落到对方图签页', async ({ page, isMobile }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    const swap = page.locator('.ui-sidebar-swap');

    await page.goto('/character');
    const icon = swap.locator('.ui-sidebar-link__icon');
    await expect(icon).toBeVisible({ visible: !isMobile });
    await expect(swap).toHaveText('货币战争', { useInnerText: true });
    await expect(swap).toHaveAttribute('aria-label', '前往货币战争');
    await expect(swap).toHaveAttribute('title', '前往货币战争');

    await expect(swap).toBeVisible();

    await swap.click();
    await expect(page).toHaveURL(/\/currency\/role$/);
    await expect(page.locator('.ui-sidebar-brand__text')).toHaveText('货币战争');
    await expect(page.locator('.ui-sidebar-brand')).toHaveAttribute('href', '/currency/role');

    await expect(icon).toBeVisible({ visible: !isMobile });
    await expect(swap).toHaveText(isMobile ? '常规' : '常规模式', { useInnerText: true });
    await expect(swap).toHaveAttribute('aria-label', '前往常规模式');
    await expect(swap).toHaveAttribute('title', '前往常规模式');

    await swap.click();
    await expect(page).toHaveURL(/\/character$/);
    await expect(page.locator('.ui-sidebar-brand')).toHaveAttribute('href', '/character');
    await noUnknownOverflow(page);
    assertNoErrors();
  });
});


test.describe('布局验收：设置入口可收起', () => {
  const pathname = (page: Page) => new URL(page.url()).pathname;

  test('站内从详情页进设置，再点设置 → 回到该详情页', { tag: '@viewport-independent' }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character/1212');
    await waitForCatalogCards(page, '.nk-hero--char');
    await page.locator('.ui-sidebar-settings').click();
    await expect.poll(() => pathname(page), '首次点击应进入设置页').toBe('/settings');
    await page.locator('.ui-sidebar-settings').click();
    await expect.poll(() => pathname(page), '再点设置应收起并回到进入前的详情页').toBe('/character/1212');
    assertNoErrors();
  });

  test('直达设置页（无站内历史），再点设置 → 兜底回本模式角色图鉴', { tag: '@viewport-independent' }, async ({ page }) => {
    await page.goto('/settings');
    await page.waitForSelector('.nk-settings', { state: 'attached', timeout: 15_000 });
    await page.locator('.ui-sidebar-settings').click();
    await expect.poll(() => pathname(page), '直达设置页返回角色图鉴').toBe('/character');
    await expect(page.locator('.nk-settings')).toHaveCount(0);
  });

  test('货币战争模式：站内进入再点回原页；直达则兜底回货币战争角色图鉴', { tag: '@viewport-independent' }, async ({ page }) => {
    await page.goto('/currency/role');
    await waitForCatalogCards(page);
    await page.locator('.ui-sidebar-settings').click();
    await expect.poll(() => pathname(page)).toBe('/currency/settings');
    await page.locator('.ui-sidebar-settings').click();
    await expect.poll(() => pathname(page), '再点设置应收起并回到进入前的货币战争页').toBe('/currency/role');

    await page.goto('/currency/settings');
    await page.waitForSelector('.nk-settings', { state: 'attached', timeout: 15_000 });
    await page.locator('.ui-sidebar-settings').click();
    await expect.poll(() => pathname(page), '兜底落点必须是本模式角色图鉴').toBe('/currency/role');
  });

  test('详情加载中离开后，迟到的同版本数据不能改写设置页标题', { tag: '@viewport-independent' }, async ({ page }) => {
    const data = '/data/cn/characters/1001.json';
    const requests: URL[] = [];
    page.on('request', (req) => {
      const url = new URL(req.url());
      if (url.pathname.startsWith('/data/cn/')) requests.push(url);
    });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    await page.route((url) => url.pathname === data, async (route) => {
      await gate;
      await route.continue();
    });
    try {
      await page.goto('/character/1001', { waitUntil: 'domcontentloaded' });
      await expect.poll(() => requests.some((url) => url.pathname === data)).toBe(true);
      await page.locator('.ui-sidebar-settings').click();
      await expect(page.locator('.nk-settings')).toBeVisible();
      const title = await page.title();
      const finished = page.waitForEvent('requestfinished', (req) => new URL(req.url()).pathname === data);
      release();
      await finished;
      await settleAnimations(page);
      await expect(page).toHaveTitle(title);
      expect(requests.filter((url) => /\/(elements|paths|properties)(\.index)?\.json$/.test(url.pathname))).toEqual([]);
      if (process.env.E2E_PREVIEW === '1') {
        const revisions = requests.map((url) => url.searchParams.get('v'));
        expect(revisions[0]).toMatch(/^[a-f0-9]{20}$/);
        expect(new Set(revisions).size).toBe(1);
      }
    } finally {
      release();
    }
  });

  test('首屏 chunk 就绪前点设置：收起仍须回本页 URL', { tag: '@viewport-independent' }, async ({ page }) => {
    await page.route('**/*CatalogView*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      await route.continue();
    });
    await page.goto('/character', { waitUntil: 'domcontentloaded' });
    const settings = page.locator('.ui-sidebar-settings');
    await expect(settings).toBeVisible();
    const shellOnly = await page.evaluate(() => {
      const app = document.getElementById('app');
      return !!app && [...app.children].every((el) => el.matches('.ui-site-header, .nk-toast-container'));
    });
    expect(shellOnly, '前置条件：点进设置时首屏视图尚未挂载（延迟 chunk 生效）').toBe(true);
    await settings.click();
    await expect.poll(() => pathname(page)).toBe('/settings');
    await settings.click();
    await expect
      .poll(() => pathname(page), { timeout: 15_000, message: '收起必须回本次落地的 URL' })
      .toBe('/character');
  });
});
