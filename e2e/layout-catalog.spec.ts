import { test, expect } from '@playwright/test';
import { collectConsoleIssues } from './helpers';
import { noUnknownOverflow } from './layout.shared';

const VIRTUAL_PAGES = ['/monster'];

for (const [route, card] of [['character', '.nk-idx-card'], ['lightcone', '.nk-lc-card']]) {
  test(`/${route}：旧版本参数不影响默认上新顺序`, async ({ page }) => {
    await page.goto(`/${route}?sort=asc&version=1.0`);
    const cards = page.locator(card);
    await expect(cards.first().locator('.nk-cat-release')).toBeVisible();
    await expect(page.getByRole('button', { name: /上线版本|版本排序/ })).toHaveCount(0);
    await expect(cards.last().locator('.nk-cat-release')).toHaveCount(0);
  });
}

test.describe('布局验收：目录引擎 · 卡片渲染', () => {

  for (const route of VIRTUAL_PAGES) {
    test(`${route}：卡片内容不得超出单元格（固定行高会静默裁掉溢出内容）`, async ({ page }) => {
      const { assertNoErrors } = collectConsoleIssues(page);
      await page.goto(route);
      await expect(page.locator('.nk-mob-card').first()).toBeVisible();

      const overflowing = await page.locator('.nk-mob-card').evaluateAll((els) =>
        els
          .map((el) => ({
            card: el.className.split(' ')[0],
            over: el.scrollHeight - el.clientHeight,
            text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24),
          }))
          .filter((x) => x.over > 1),
      );
      expect(overflowing, '卡片内容超出单元格高度（行高刻度 < 内容高）').toEqual([]);

      await noUnknownOverflow(page);
      assertNoErrors();
    });
  }

  test('/character：搜索域整块可落焦（点内距 / 放大镜一带也必须聚焦到 input）', async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.goto('/character');
    await expect(page.locator('.nk-idx-card').first()).toBeVisible();

    const box = await page.locator('.nk-cat-search').boundingBox();
    expect(box).not.toBeNull();
    for (const [dx, label] of [
      [8, '放大镜一带'],
      [box!.width - 6, '右侧内距'],
    ] as const) {
      await page.mouse.click(box!.x + dx, box!.y + box!.height / 2);
      await expect(page.locator('.nk-cat-search input'), `点${label}应聚焦输入框`).toBeFocused();
    }
    await page.keyboard.type('镜');
    await expect(page.locator('.nk-cat-search input')).toHaveValue('镜');

    await noUnknownOverflow(page);
    assertNoErrors();
  });
  test('/character：搜索与筛选并入刊头，页面不设第二条吸顶条', { tag: '@viewport-pinned' }, async ({ page }) => {
    const { assertNoErrors } = collectConsoleIssues(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/character');
    await expect(page.locator('.nk-idx-card').first()).toBeVisible();
    await expect(page.locator('.nk-cat-toolbar')).toHaveCount(0);

    const layout = await page.evaluate(() => {
      const rect = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      const mast = rect('.nk-cat-masthead');
      const search = rect('.nk-cat-search');
      const filters = rect('.nk-cat-filters-bar');
      return {
        position: getComputedStyle(document.querySelector('.nk-cat-masthead')!).position,
        searchInMast: search.top >= mast.top && search.bottom <= mast.bottom,
        filtersInMast: filters.top >= mast.top && filters.bottom <= mast.bottom + 1,
      };
    });
    expect(layout.position, '刊头不得吸顶').not.toBe('sticky');
    expect(layout.searchInMast, '搜索框应在刊头内').toBe(true);
    expect(layout.filtersInMast, '筛选行应在刊头内').toBe(true);

    await page.evaluate(() => { document.querySelector<HTMLElement>('#nk-catalog-app')!.scrollTop = 600; });
    await page.waitForTimeout(250);
    const scrolled = await page.evaluate(() => ({
      searchTop: document.querySelector('.nk-cat-search')!.getBoundingClientRect().top,
      mastBottom: document.querySelector('.nk-cat-masthead')!.getBoundingClientRect().bottom,
      navBottom: document.querySelector('nav.ui-top-nav')!.getBoundingClientRect().bottom,
    }));
    expect(scrolled.searchTop, '滚动后搜索框应随刊头滚出视口').toBeLessThan(scrolled.navBottom);
    expect(scrolled.mastBottom, '滚动后刊头应随内容滚出视口').toBeLessThan(scrolled.navBottom);

    await noUnknownOverflow(page);
    assertNoErrors();
  });

  for (const route of ['/monster']) {
    test(`${route}：被截断的卡片文本必须给出完整文本（title / aria-label）`, async ({ page }) => {
      const { assertNoErrors } = collectConsoleIssues(page);
      await page.goto(route);
      await expect(page.locator('.nk-mob-card').first()).toBeVisible();
      await page.evaluate(() => {
        const sc = [...document.querySelectorAll('*')].find(
          (e) => e.scrollHeight > e.clientHeight + 100 && /auto|scroll/.test(getComputedStyle(e).overflowY),
        );
        if (sc) sc.scrollTop = 800;
        else window.scrollTo(0, 800);
      });
      await page.waitForTimeout(400);

      const gaps = await page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll('*')) {
          if (el.children.length) continue;
          const text = (el.textContent || '').trim();
          if (!text) continue;
          const cs = getComputedStyle(el);
          if (cs.clipPath && cs.clipPath.includes('inset(50%)')) continue;
          if (el.clientWidth <= 2 && el.clientHeight <= 2) continue;
          const clipped =
            (cs.overflow !== 'visible' || cs.textOverflow === 'ellipsis') &&
            el.scrollWidth > el.clientWidth + 1 &&
            el.clientWidth > 0;
          if (!clipped) continue;
          const flat = (v: string | null): string => (v || '').replace(/\s+/g, ' ').trim();
          const flatText = flat(text);
          let cur: Element | null = el;
          let found = false;
          for (let i = 0; i < 5 && cur && cur !== document.body; i++) {
            const t = flat(cur.getAttribute('title'));
            const a = flat(cur.getAttribute('aria-label'));
            if ((t && t.includes(flatText)) || (a && a.includes(flatText))) { found = true; break; }
            cur = cur.parentElement;
          }
          if (!found) {
            const cls = (el.className || '').toString().split(' ').slice(0, 2).join('.');
            out.push(`${cls || el.tagName.toLowerCase()}「${text.slice(0, 16)}」${el.clientWidth}/${el.scrollWidth}px`);
          }
        }
        return out;
      });
      expect(gaps, `${route}：截断但无可复原文本`).toEqual([]);

      await noUnknownOverflow(page);
      assertNoErrors();
    });
  }

  test.describe('角色卡副行：任何视口不折行，且信息不因视觉隐藏而丢失', () => {
    for (const width of [390, 1440]) {
      test(`/character @${width}`, { tag: ['@visual-detail', '@viewport-pinned'] }, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/character');
        await expect(page.locator('a.nk-idx-card').first()).toBeVisible();
        await page.waitForTimeout(500);

        const r = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('a.nk-idx-card')].filter(
            (c) => c.querySelectorAll('.nk-idx-card__tag').length === 2,
          );
          const wrapped: string[] = [];
          for (const c of cards) {
            const tops = [...c.querySelectorAll('.nk-idx-card__tag')].map((t) =>
              Math.round(t.getBoundingClientRect().top),
            );
            if (new Set(tops).size > 1) {
              wrapped.push((c.querySelector('.nk-idx-card__name')?.textContent || '').trim());
            }
          }
          const t = cards[0]?.querySelector('.nk-idx-card__tag-text');
          const cs = t ? getComputedStyle(t) : null;
          const box = t?.getBoundingClientRect();
          const srOnly = !!cs && cs.display !== 'none' && !!box && box.width <= 2 && box.height <= 2;
          const vis = !!box && box.width > 2;
          return {
            n: cards.length,
            wrapped,
            text: (t?.textContent || '').trim(),
            srOnly,
            visible: vis,
            a11yText: (cards[0]?.textContent || '').replace(/\s+/g, ' ').trim(),
          };
        });

        expect(r.n, '应渲染出带两项元信息的角色卡').toBeGreaterThan(0);
        expect(r.wrapped, '副行折成两行的卡片').toEqual([]);
        expect(r.text.length, '副行文字必须有内容（无论是否可见）').toBeGreaterThan(0);
        expect(r.srOnly || r.visible, '副行文字须「可见」或「sr-only 隐藏」二者之一').toBe(true);
        expect(r.a11yText, '属性文本必须在无障碍树中').toContain(r.text);

        await noUnknownOverflow(page);
      });
    }
  });
});
